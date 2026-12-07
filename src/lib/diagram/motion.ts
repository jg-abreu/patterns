// Pure helpers for the motion layer (no DOM): the browser script animates with these.
import type { Diagram, DiagramNode } from './types.ts';

const NUMBER = /\d+(?:\.\d+)?/g;

function decimals(text: string): number {
  return text.split('.')[1]?.length ?? 0;
}

/**
 * Interpolates the numbers of two texts that differ only in numbers.
 * Returns null when they differ in anything else (or have no numbers to count).
 */
export function numericTween(from: string, to: string, t: number): string | null {
  const a = from.match(NUMBER);
  const b = to.match(NUMBER);
  if (!a || !b || a.length !== b.length) return null;
  const skeletonFrom = from.split(NUMBER);
  const skeletonTo = to.split(NUMBER);
  if (skeletonFrom.length !== skeletonTo.length || skeletonFrom.some((part, i) => part !== skeletonTo[i])) return null;
  if (!(t > 0)) return from;
  if (t >= 1) return to;

  let out = skeletonFrom[0];
  for (let i = 0; i < a.length; i++) {
    const x = Number(a[i]);
    const y = Number(b[i]);
    const value = x + (y - x) * t;
    const places = Math.max(decimals(a[i]), decimals(b[i]));
    out += (places === 0 ? Math.round(value) : value.toFixed(places)) + skeletonFrom[i + 1];
  }
  return out;
}

const TOKEN_H = 20;
const TOKEN_GAP = 6;
/** Space between the token row and the box's left and right edges. */
const TOKEN_PAD = 20;
/** Horizontal room the token's own text leaves inside the pill. */
const TOKEN_TEXT_PAD = 8;
const TOKEN_MAX_W = 96;
const TOKEN_MIN_W = 24;
/** Space between the node text and the token band, and between the band and the box bottom. */
const TOKEN_TOP_GAP = 10;
const TOKEN_BOTTOM_GAP = 16;

// Text geometry of a node, relative to the box center. StepPlayer.astro draws with these, so
// tokens (placed from the same numbers) cannot drift onto the text.
export const LABEL_DY_PLAIN = 5;
export const LABEL_DY_WITH_SUB = -4;
export const SUBLABEL_DY = 14;
export const TEXT_DESCENT = 4;

/** Y of the bottom of the node's text block (label, plus sublabel when the node has one). */
export function textBottom(node: DiagramNode, hasSublabel: boolean): number {
  return node.y + node.h / 2 + (hasSublabel ? SUBLABEL_DY : LABEL_DY_PLAIN) + TEXT_DESCENT;
}

/** Smallest node height that fits the text, a token band and the margins. */
export function minTokenNodeHeight(hasSublabel: boolean): number {
  const below = (hasSublabel ? SUBLABEL_DY : LABEL_DY_PLAIN) + TEXT_DESCENT + TOKEN_TOP_GAP + TOKEN_H + TOKEN_BOTTOM_GAP;
  return 2 * below;
}

/**
 * Slot `slot` of `count` tokens in a row below the node text, centered and inside the box.
 * Callers pass count = (highest visible slot on that node) + 1; `slot` is clamped to [0, count-1]
 * and a token is never narrower than 24.
 */
export function tokenRect(
  node: DiagramNode,
  slot: number,
  count: number,
  hasSublabel = false,
): { x: number; y: number; w: number; h: number } {
  const n = Math.max(1, Math.trunc(count) || 1);
  const k = Math.min(Math.max(Math.trunc(slot) || 0, 0), n - 1);
  const w = Math.max(TOKEN_MIN_W, Math.min(TOKEN_MAX_W, (node.w - 2 * TOKEN_PAD - TOKEN_GAP * (n - 1)) / n));
  const total = n * w + TOKEN_GAP * (n - 1);
  // The band runs from just below the text to TOKEN_BOTTOM_GAP above the box bottom; the row
  // sits centered in it, so taller boxes get even space above and below the tokens.
  const highest = textBottom(node, hasSublabel) + TOKEN_TOP_GAP;
  const lowest = node.y + node.h - TOKEN_BOTTOM_GAP - TOKEN_H;
  return {
    x: node.x + (node.w - total) / 2 + k * (w + TOKEN_GAP),
    y: lowest >= highest ? (highest + lowest) / 2 : lowest,
    w,
    h: TOKEN_H,
  };
}

/** Message indices grouped by wave, waves in ascending order (indices keep their original order). */
export function waves(messages: { wave?: number }[]): number[][] {
  const groups = new Map<number, number[]>();
  messages.forEach((m, i) => {
    const w = m.wave ?? 0;
    const list = groups.get(w);
    if (list) list.push(i);
    else groups.set(w, [i]);
  });
  return [...groups.entries()].sort((x, y) => x[0] - y[0]).map(([, list]) => list);
}

export type TokenBox = { x: number; y: number; w: number; h: number };

/**
 * Where every token is drawn for one step (null = hidden). Same rules as the validator:
 * a node counts as having a sublabel when it has one or any step relabels it, and each node
 * lays its tokens out for count = (highest visible slot on it) + 1.
 */
export function tokenLayout(
  d: Diagram,
  tokens: Record<string, { at: string; slot: number } | null>,
): Record<string, TokenBox | null> {
  const relabeled = new Set(d.steps.flatMap((s) => Object.keys(s.labels ?? {})));
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const highest = new Map<string, number>();
  for (const place of Object.values(tokens)) {
    if (place) highest.set(place.at, Math.max(highest.get(place.at) ?? 0, place.slot));
  }
  const out: Record<string, TokenBox | null> = {};
  for (const [id, place] of Object.entries(tokens)) {
    const node = place ? byId.get(place.at) : undefined;
    out[id] =
      place && node
        ? tokenRect(node, place.slot, (highest.get(place.at) ?? 0) + 1, Boolean(node.sublabel) || relabeled.has(node.id))
        : null;
  }
  return out;
}

/** Average glyph width of the 11px token text; rough on purpose (no DOM at build time). */
const TOKEN_CHAR_W = 6.2;

/** The token's label, cut with an ellipsis when it would not fit a token `w` wide. */
export function fitTokenLabel(label: string, w: number): string {
  const max = Math.max(1, Math.floor((w - TOKEN_TEXT_PAD) / TOKEN_CHAR_W));
  return label.length <= max ? label : `${label.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}
