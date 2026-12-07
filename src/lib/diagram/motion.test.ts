import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numericTween, tokenRect, waves } from './motion.ts';
import type { DiagramNode } from './types.ts';

test('numericTween interpolates integers', () => {
  assert.equal(numericTween('total 3', 'total 7', 0.5), 'total 5');
});

test('numericTween returns null when text differs beyond numbers', () => {
  assert.equal(numericTween('aberto', 'pago', 0.5), null);
  assert.equal(numericTween('a 1', 'b 2', 0.5), null);
});

test('numericTween ends are exact', () => {
  assert.equal(numericTween('total 3', 'total 7', 0), 'total 3');
  assert.equal(numericTween('total 3', 'total 7', 1), 'total 7');
});

test('numericTween handles decimals', () => {
  assert.equal(numericTween('1.5 s', '3.5 s', 0.5), '2.5 s');
  assert.equal(numericTween('1.5 s', '3.5 s', 1), '3.5 s');
  assert.equal(numericTween('1.5 s', '3.5 s', 0), '1.5 s');
});

test('numericTween returns null when the count of numbers differs', () => {
  assert.equal(numericTween('1 de 2', '3', 0.5), null);
});

test('numericTween rounds when both ends are integers', () => {
  assert.equal(numericTween('0', '10', 0.34), '3');
});

test('tokenRect stays inside the box', () => {
  const node: DiagramNode = { id: 'n', label: { pt: 'N', en: 'N' }, x: 100, y: 50, w: 200, h: 90 };
  for (const count of [1, 3]) {
    for (let slot = 0; slot < count; slot++) {
      const r = tokenRect(node, slot, count);
      assert.equal(r.h, 20);
      assert.ok(r.x >= node.x && r.x + r.w <= node.x + node.w, `x ${count}/${slot}`);
      assert.ok(r.y >= node.y && r.y + r.h <= node.y + node.h, `y ${count}/${slot}`);
    }
  }
  assert.equal(tokenRect(node, 0, 1).w, 96);
  assert.equal(tokenRect(node, 0, 3).w, (200 - 16 - 12) / 3);
});

test('tokenRect slots do not overlap', () => {
  const node: DiagramNode = { id: 'n', label: { pt: 'N', en: 'N' }, x: 0, y: 0, w: 200, h: 90 };
  const a = tokenRect(node, 0, 3);
  const b = tokenRect(node, 1, 3);
  assert.ok(b.x >= a.x + a.w + 6 - 1e-9);
});

test('waves groups message indices by wave ascending', () => {
  assert.deepEqual(waves([{ wave: 1 }, { wave: 0 }, { wave: 1 }, { wave: 0 }]), [[1, 3], [0, 2]]);
  assert.deepEqual(waves([]), []);
});
