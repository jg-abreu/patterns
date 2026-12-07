import type { Diagram, L10n, PageDiagrams } from './types.ts';
import { minTokenNodeHeight } from './motion.ts';
import { appearSteps } from './step-state.ts';

const LANGS = ['pt', 'en'] as const;

function lineCount(source: string): number {
  if (source === '') return 0;
  const lines = source.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

export function validateDiagram(d: Diagram, slug: string): string[] {
  const errors: string[] = [];
  const err = (msg: string) => errors.push(`${slug}: ${msg}`);

  const checkL10n = (value: L10n | undefined, where: string) => {
    for (const lang of LANGS) {
      if (typeof value?.[lang] !== 'string' || value[lang].trim() === '') {
        err(`${where} is missing text for "${lang}"`);
      }
    }
  };

  // Stage aspect (ruling R10): the full-screen stage sizes the diagram column from w/h; outside
  // this range the SVG leaves blank space above and below it (or gets too narrow).
  const [vbW, vbH] = d.viewBox;
  const aspect = vbW / vbH;
  if (!(aspect >= 1.2 && aspect <= 1.6)) err(`viewBox aspect ${aspect.toFixed(2)} outside 1.2–1.6`);

  // Nodes
  const nodeIds = new Set<string>();
  for (const n of d.nodes) {
    if (nodeIds.has(n.id)) err(`duplicate node id "${n.id}"`);
    nodeIds.add(n.id);
    checkL10n(n.label, `node "${n.id}" label`);
  }

  // Edges
  const edgeIds = new Set<string>();
  for (const e of d.edges) {
    if (edgeIds.has(e.id)) err(`duplicate edge id "${e.id}"`);
    edgeIds.add(e.id);
    if (!nodeIds.has(e.from)) err(`edge "${e.id}" has unknown from node "${e.from}"`);
    if (!nodeIds.has(e.to)) err(`edge "${e.id}" has unknown to node "${e.to}"`);
    if (e.label) checkL10n(e.label, `edge "${e.id}" label`);
  }

  // Progressive reveal: appearAt is a 1-based step, and an edge cannot enter before its nodes.
  const appearOk = (v: number | undefined) => v === undefined || (Number.isInteger(v) && v >= 1 && v <= d.steps.length);
  for (const n of d.nodes) {
    if (!appearOk(n.appearAt)) err(`node "${n.id}" appearAt ${n.appearAt} must be an integer from 1 to ${d.steps.length}`);
  }
  const nodeAppear = new Map(d.nodes.map((n) => [n.id, n.appearAt]));
  for (const e of d.edges) {
    if (!appearOk(e.appearAt)) {
      err(`edge "${e.id}" appearAt ${e.appearAt} must be an integer from 1 to ${d.steps.length}`);
      continue;
    }
    if (e.appearAt === undefined) continue;
    for (const end of [e.from, e.to]) {
      const at = nodeAppear.get(end);
      if (at !== undefined && e.appearAt < at) err(`edge "${e.id}" appearAt ${e.appearAt} is before its node "${end}" (appearAt ${at})`);
    }
  }

  // Tokens
  const tokenIds = new Set<string>();
  for (const t of d.tokens ?? []) {
    if (tokenIds.has(t.id)) err(`duplicate token id "${t.id}"`);
    tokenIds.add(t.id);
    checkL10n(t.label, `token "${t.id}" label`);
  }

  // Mine reference
  const mine = d.code.mine;
  let mineLines = 0;
  if (mine) {
    if (!/^[0-9a-f]{40}$/.test(mine.commit)) {
      err(`mine commit "${mine.commit}" must be a 40-hex SHA, not a branch or short hash`);
    }
    const [start, end] = mine.lines;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
      err(`mine lines [${start}, ${end}] must be integers with 1 <= start <= end`);
    } else {
      mineLines = end - start + 1;
    }
  }
  const theory = d.code.theory;
  const theoryLines = theory ? lineCount(theory.source) : 0;

  // Steps
  if (d.steps.length === 0) err('diagram has no steps');
  d.steps.forEach((s, i) => {
    const at = `step ${i + 1}`;
    checkL10n(s.title, `${at} title`);
    checkL10n(s.text, `${at} text`);
    for (const id of Object.keys(s.nodes ?? {})) {
      if (!nodeIds.has(id)) err(`${at} references unknown node "${id}"`);
    }
    for (const id of Object.keys(s.edges ?? {})) {
      if (!edgeIds.has(id)) err(`${at} references unknown edge "${id}"`);
    }
    for (const [id, label] of Object.entries(s.labels ?? {})) {
      if (!nodeIds.has(id)) err(`${at} labels unknown node "${id}"`);
      checkL10n(label, `${at} label "${id}"`);
    }
    (s.messages ?? []).forEach((m, j) => {
      if (!edgeIds.has(m.edge)) err(`${at} message ${j + 1} uses unknown edge "${m.edge}"`);
      if (m.label) checkL10n(m.label, `${at} message ${j + 1} label`);
      if (m.wave !== undefined && (!Number.isInteger(m.wave) || m.wave < 0)) {
        err(`${at} message ${j + 1} wave ${m.wave} must be a non-negative integer`);
      }
    });
    for (const [id, place] of Object.entries(s.tokens ?? {})) {
      if (!tokenIds.has(id)) err(`${at} positions unknown token "${id}"`);
      if (place === null) continue;
      if (!nodeIds.has(place.at)) err(`${at} token "${id}" is at unknown node "${place.at}"`);
      if (place.slot !== undefined && (!Number.isInteger(place.slot) || place.slot < 0)) {
        err(`${at} token "${id}" slot ${place.slot} must be a non-negative integer`);
      }
    }
    const theoryHighlights = s.code.theory ?? [];
    if (theoryHighlights.length > 0 && !theory) {
      err(`${at} uses code.theory but the diagram has no code.theory`);
    } else if (theory) {
      for (const line of theoryHighlights) {
        if (!Number.isInteger(line) || line < 1 || line > theoryLines) {
          err(`${at} highlights theory line ${line}, but theory has ${theoryLines} lines`);
        }
      }
    }
    const mineHighlights = s.code.mine ?? [];
    if (mineHighlights.length > 0 && !mine) {
      err(`${at} uses code.mine but the diagram has no code.mine`);
    } else if (mine) {
      for (const line of mineHighlights) {
        if (!Number.isInteger(line) || line < 1 || line > mineLines) {
          err(`${at} highlights mine line ${line}, but mine snippet has ${mineLines} lines`);
        }
      }
    }
  });

  // Progressive reveal: whatever a step cites (state, label, token host, edge state, message) must
  // already be on screen in that step, or the step would act on an invisible element.
  const appear = appearSteps(d);
  const enters = (kind: 'node' | 'edge', id: string, i: number, what: string) => {
    const at = kind === 'node' ? appear.nodes[id] : appear.edges[id];
    if (at !== undefined && at > i) {
      err(`step ${i + 1} cites ${kind} "${id}" (${what}) before it enters at step ${at + 1}`);
    }
  };
  d.steps.forEach((s, i) => {
    for (const id of Object.keys(s.nodes ?? {})) enters('node', id, i, 'state');
    for (const id of Object.keys(s.labels ?? {})) enters('node', id, i, 'label');
    for (const [tk, place] of Object.entries(s.tokens ?? {})) if (place) enters('node', place.at, i, `token "${tk}"`);
    for (const id of Object.keys(s.edges ?? {})) enters('edge', id, i, 'state');
    for (const m of s.messages ?? []) enters('edge', m.edge, i, 'message');
  });

  // Tokens: nodes that host them must fit them, and two visible tokens cannot share a slot.
  const relabeled = new Set(d.steps.flatMap((s) => Object.keys(s.labels ?? {})));
  const tokenHosts = new Set<string>();
  const where = new Map<string, { at: string; slot: number } | null>();
  d.steps.forEach((s, i) => {
    for (const [id, place] of Object.entries(s.tokens ?? {})) {
      where.set(id, place === null || !place ? null : { at: place.at, slot: place.slot ?? 0 });
      if (place && nodeIds.has(place.at)) tokenHosts.add(place.at);
    }
    const seen = new Map<string, string>();
    for (const [id, place] of where) {
      if (!place) continue;
      const key = `${place.at}#${place.slot}`;
      if (seen.has(key)) err(`step ${i + 1} node "${place.at}" slot ${place.slot} holds two tokens ("${seen.get(key)}" and "${id}")`);
      else seen.set(key, id);
    }
  });
  for (const n of d.nodes) {
    if (!tokenHosts.has(n.id)) continue;
    const min = minTokenNodeHeight(Boolean(n.sublabel) || relabeled.has(n.id));
    if (n.h < min) err(`node "${n.id}" too short for tokens (min h ${min})`);
  }

  return errors;
}

/**
 * A page's two chapters (spec 4 and 7.2): each one is validated by the usual rules, with the
 * chapter in the error prefix ("observer/story: ..."). The story shows only the didactic code
 * (code.theory) and the project only the real snippet (code.mine).
 */
export function validatePage(p: PageDiagrams, slug: string): string[] {
  if (!p || typeof p !== 'object' || !p.story || !p.project) {
    return [`${slug}: diagram.ts must export default { story, project }`];
  }
  const story = `${slug}/story`;
  const project = `${slug}/project`;
  const errors = [...validateDiagram(p.story, story), ...validateDiagram(p.project, project)];

  if (!p.story.code.theory) errors.push(`${story}: the story needs code.theory`);
  if (p.story.code.mine) errors.push(`${story}: the story cannot have code.mine (that is the project chapter)`);
  p.story.steps.forEach((s, i) => {
    if (s.code.mine) errors.push(`${story}: step ${i + 1} uses code.mine; the story only highlights code.theory`);
  });

  if (!p.project.code.mine) errors.push(`${project}: the project needs code.mine`);
  if (p.project.code.theory) errors.push(`${project}: the project cannot have code.theory (that is the story chapter)`);
  p.project.steps.forEach((s, i) => {
    if (s.code.theory) errors.push(`${project}: step ${i + 1} uses code.theory; the project only highlights code.mine`);
  });

  return errors;
}
