export type L10n = { pt: string; en: string };
export type NodeKind = 'class' | 'object' | 'service' | 'db' | 'queue' | 'client';

export interface DiagramNode {
  id: string;
  label: L10n;
  sublabel?: L10n;
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: NodeKind;
  /** 1-based step where the node enters, overriding the computed one (spec 7.8 item 7). */
  appearAt?: number;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: L10n;
  curve?: number;
  /** 1-based step where the edge enters, overriding the computed one (spec 7.8 item 7). */
  appearAt?: number;
}

export type NodeState = 'active' | 'done' | 'dim';
export type EdgeState = 'idle' | 'static' | 'flow';

export interface StepMessage {
  edge: string;
  label?: L10n;
  reverse?: boolean;
  wave?: number;
}

export interface DiagramToken {
  id: string;
  label: L10n;
  kind?: NodeKind;
}

export type TokenPlacement = { at: string; slot?: number } | null;

export interface Step {
  title: L10n;
  text: L10n;
  nodes?: Record<string, NodeState>;
  edges?: Record<string, EdgeState>;
  labels?: Record<string, L10n>;
  messages?: StepMessage[];
  tokens?: Record<string, TokenPlacement>;
  code: { theory?: number[]; mine?: number[] };
}

export interface MineRef {
  repo: string;
  path: string;
  commit: string;
  lines: [number, number];
  lang: string;
}

export interface Diagram {
  viewBox: [number, number];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  tokens?: DiagramToken[];
  steps: Step[];
  /** The story chapter has only `theory`; the project chapter only `mine` (spec 7.2). */
  code: { theory?: { lang: string; source: string }; mine?: MineRef };
}

/** What every page's diagram.ts exports by default: its two animated chapters (spec 4). */
export interface PageDiagrams {
  story: Diagram;
  project: Diagram;
}
