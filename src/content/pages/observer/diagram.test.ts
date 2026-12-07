import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Observer story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { order: 1, email: 1, stock: 1, invoice: 1, loyalty: 3 });
  assert.deepEqual(oneBased(a.edges), { callEmail: 2, callStock: 2, callInvoice: 2, callLoyalty: 5 });
  assert.ok(noAppearAt(page.story));
});

test('Observer project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { cache: 1, visitor: 1, service: 2, events: 3 });
  assert.deepEqual(oneBased(a.edges), { serve: 1, publish: 3, deliver: 4, read: 5 });
  assert.ok(noAppearAt(page.project));
});
