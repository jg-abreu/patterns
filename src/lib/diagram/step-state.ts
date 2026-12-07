// Pure: shared by the build (initial HTML) and the browser script (each click). No DOM here.
import type { Locale } from '../i18n.ts';
import type { Diagram, EdgeState, NodeState } from './types.ts';

export type CodeTab = 'theory' | 'mine';

export interface StepState {
  nodes: Record<string, NodeState | 'idle'>;
  edges: Record<string, EdgeState>;
  /** Text under each node: the sublabel, replaced by the latest step that changed it. */
  nodeLabels: Record<string, string>;
  /** Text on each edge: always the edge's own label (steps never change it). */
  edgeLabels: Record<string, string>;
  /** Where each token is, accumulated from step 0 to this one; null = hidden or never placed. */
  tokens: Record<string, { at: string; slot: number } | null>;
  /** Messages travelling in this step only, stably sorted by wave. */
  messages: { edge: string; label: string; reverse: boolean; wave: number }[];
  /** 1-based lines to highlight in the active tab's snippet. */
  lines: number[];
  title: string;
  text: string;
  canPrev: boolean;
  canNext: boolean;
  /** Which nodes and edges have entered the scene by this step (all of them in the last step). */
  visible: { nodes: Record<string, boolean>; edges: Record<string, boolean> };
}

/**
 * 0-based step where each node and edge enters (spec 7.8 item 7). An element's own step is the
 * first step citing it (nodes, edges, labels, messages, tokens.at; never cited = the last step).
 * A node enters at min(own, entry step of any edge joined to it); an edge at max(own, both of its
 * nodes). The two rules feed each other, so they are iterated from below to the smallest steps
 * that satisfy both: a node is never pulled in by an edge that itself enters later. `appearAt`
 * (1-based) on a node or edge replaces its computed step.
 */
export function appearSteps(d: Diagram): { nodes: Record<string, number>; edges: Record<string, number> } {
  const last = d.steps.length - 1;
  const ownNode = new Map<string, number>();
  const ownEdge = new Map<string, number>();
  const cite = (map: Map<string, number>, id: string, i: number) => {
    if (!map.has(id)) map.set(id, i);
  };
  d.steps.forEach((s, i) => {
    for (const id of Object.keys(s.nodes ?? {})) cite(ownNode, id, i);
    for (const id of Object.keys(s.labels ?? {})) cite(ownNode, id, i);
    for (const place of Object.values(s.tokens ?? {})) if (place) cite(ownNode, place.at, i);
    for (const id of Object.keys(s.edges ?? {})) cite(ownEdge, id, i);
    for (const m of s.messages ?? []) cite(ownEdge, m.edge, i);
  });
  const override = (appearAt: number | undefined) => (appearAt === undefined ? undefined : appearAt - 1);
  const edgeBase = (e: Diagram['edges'][number]) => override(e.appearAt) ?? ownEdge.get(e.id) ?? last;

  // Start every node at its lowest possible step (own, or any joined edge's base), then raise
  // nodes and edges until both rules hold. Values only grow and are bounded by `last`.
  const nodes: Record<string, number> = {};
  for (const n of d.nodes) {
    let at = ownNode.get(n.id) ?? last;
    for (const e of d.edges) if (e.from === n.id || e.to === n.id) at = Math.min(at, edgeBase(e));
    nodes[n.id] = override(n.appearAt) ?? at;
  }
  const edges: Record<string, number> = {};
  for (let changed = true; changed; ) {
    changed = false;
    for (const e of d.edges) {
      edges[e.id] = override(e.appearAt) ?? Math.max(edgeBase(e), nodes[e.from] ?? 0, nodes[e.to] ?? 0);
    }
    for (const n of d.nodes) {
      if (n.appearAt !== undefined) continue;
      let at = ownNode.get(n.id) ?? last;
      for (const e of d.edges) if (e.from === n.id || e.to === n.id) at = Math.min(at, edges[e.id]);
      if (at !== nodes[n.id]) {
        nodes[n.id] = at;
        changed = true;
      }
    }
  }
  return { nodes, edges };
}

export function computeStepState(d: Diagram, index: number, locale: Locale, tab: CodeTab): StepState {
  const last = d.steps.length - 1;
  const i = Math.min(Math.max(Math.trunc(index) || 0, 0), last);
  const step = d.steps[i];

  const nodes: Record<string, NodeState | 'idle'> = {};
  for (const n of d.nodes) nodes[n.id] = step.nodes?.[n.id] ?? 'idle';

  const edges: Record<string, EdgeState> = {};
  for (const e of d.edges) edges[e.id] = step.edges?.[e.id] ?? 'idle';

  const nodeLabels: Record<string, string> = {};
  for (const n of d.nodes) if (n.sublabel) nodeLabels[n.id] = n.sublabel[locale];
  for (const s of d.steps.slice(0, i + 1)) {
    for (const [id, value] of Object.entries(s.labels ?? {})) nodeLabels[id] = value[locale];
  }

  const edgeLabels: Record<string, string> = {};
  for (const e of d.edges) if (e.label) edgeLabels[e.id] = e.label[locale];

  const tokens: Record<string, { at: string; slot: number } | null> = {};
  for (const t of d.tokens ?? []) tokens[t.id] = null;
  for (const s of d.steps.slice(0, i + 1)) {
    for (const [id, place] of Object.entries(s.tokens ?? {})) {
      tokens[id] = place === null ? null : { at: place.at, slot: place.slot ?? 0 };
    }
  }

  const messages = (step.messages ?? [])
    .map((m) => ({ edge: m.edge, label: m.label?.[locale] ?? '', reverse: m.reverse ?? false, wave: m.wave ?? 0 }))
    .sort((x, y) => x.wave - y.wave);

  const appear = appearSteps(d);
  const shown = (at: number) => i === last || at <= i;
  const visible = { nodes: {} as Record<string, boolean>, edges: {} as Record<string, boolean> };
  for (const [id, at] of Object.entries(appear.nodes)) visible.nodes[id] = shown(at);
  for (const [id, at] of Object.entries(appear.edges)) visible.edges[id] = shown(at);

  return {
    nodes,
    edges,
    nodeLabels,
    edgeLabels,
    tokens,
    messages,
    lines: (tab === 'mine' ? step.code.mine : step.code.theory) ?? [],
    title: step.title[locale],
    text: step.text[locale],
    canPrev: i > 0,
    canNext: i < last,
    visible,
  };
}
