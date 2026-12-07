// Pure helpers for the motion layer (no DOM): the browser script animates with these.
import type { DiagramNode } from './types.ts';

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
  if (!a || !b || a.length === 0 || a.length !== b.length) return null;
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
const TOKEN_PAD = 8;
const TOKEN_MAX_W = 96;

/** Slot `slot` of `count` tokens lined up along the bottom of the box, centered and never outside it. */
export function tokenRect(node: DiagramNode, slot: number, count: number): { x: number; y: number; w: number; h: number } {
  const n = Math.max(1, count);
  const w = Math.min(TOKEN_MAX_W, (node.w - 2 * TOKEN_PAD - TOKEN_GAP * (n - 1)) / n);
  const total = n * w + TOKEN_GAP * (n - 1);
  return {
    x: node.x + (node.w - total) / 2 + slot * (w + TOKEN_GAP),
    y: node.y + node.h - TOKEN_PAD / 2 - TOKEN_H,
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
