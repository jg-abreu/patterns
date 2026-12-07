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
  };
}
