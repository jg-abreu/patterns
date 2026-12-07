import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minTokenNodeHeight, numericTween, textBottom, tokenRect, waves } from './motion.ts';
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

test('tokenRect sits below the text, inside a 60-high box, with and without sublabel', () => {
  const node: DiagramNode = { id: 'n', label: { pt: 'N', en: 'N' }, x: 0, y: 0, w: 200, h: 60 };
  for (const sub of [false, true]) {
    for (const count of [1, 3]) {
      for (let slot = 0; slot < count; slot++) {
        const r = tokenRect(node, slot, count, sub);
        assert.ok(r.y >= textBottom(node, sub) || r.y + r.h <= node.y + node.h - 4, 'in box');
        assert.ok(r.y + r.h <= node.y + node.h - 4, `bottom sub=${sub}`);
        assert.ok(r.x >= 0 && r.x + r.w <= 200);
      }
    }
  }
  // Tall enough: the band starts 8 below the text block.
  const tall: DiagramNode = { ...node, h: 120 };
  assert.equal(tokenRect(tall, 0, 1, false).y, textBottom(tall, false) + 8);
  assert.equal(tokenRect(tall, 0, 1, true).y, textBottom(tall, true) + 8);
  assert.ok(tall.h >= minTokenNodeHeight(true));
  assert.equal(tokenRect({ ...node, h: minTokenNodeHeight(true) }, 0, 1, true).y, textBottom({ ...node, h: minTokenNodeHeight(true) }, true) + 8);
});

test('tokenRect clamps slot into [0, count-1]', () => {
  const node: DiagramNode = { id: 'n', label: { pt: 'N', en: 'N' }, x: 0, y: 0, w: 200, h: 120 };
  assert.deepEqual(tokenRect(node, 9, 2), tokenRect(node, 1, 2));
  assert.deepEqual(tokenRect(node, -3, 2), tokenRect(node, 0, 2));
});

test('tokenRect keeps width >= 24 for a large count', () => {
  const node: DiagramNode = { id: 'n', label: { pt: 'N', en: 'N' }, x: 0, y: 0, w: 120, h: 120 };
  assert.equal(tokenRect(node, 0, 50).w, 24);
});
