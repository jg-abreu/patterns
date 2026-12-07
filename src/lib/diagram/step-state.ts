// Pure: shared by the build (initial HTML) and the browser script (each click). No DOM here.
import type { Locale } from '../i18n.ts';
import type { Diagram, EdgeState, NodeState } from './types.ts';

export type CodeTab = 'theory' | 'mine';

export interface StepState {
  nodes: Record<string, NodeState | 'idle'>;
  edges: Record<string, EdgeState>;
  /** Text under each node (or on each edge): the original, replaced by the latest step that changed it. */
  labels: Record<string, string>;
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

  const labels: Record<string, string> = {};
  for (const n of d.nodes) if (n.sublabel) labels[n.id] = n.sublabel[locale];
  for (const e of d.edges) if (e.label) labels[e.id] = e.label[locale];
  for (const s of d.steps.slice(0, i + 1)) {
    for (const [id, value] of Object.entries(s.labels ?? {})) labels[id] = value[locale];
  }

  return {
    nodes,
    edges,
    labels,
    lines: (tab === 'mine' ? step.code.mine : step.code.theory) ?? [],
    title: step.title[locale],
    text: step.text[locale],
    canPrev: i > 0,
    canNext: i < last,
  };
}
