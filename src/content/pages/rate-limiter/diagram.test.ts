import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Rate limiter story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { ana: 1, bruno: 1, printer: 1, limiter: 4 });
  assert.deepEqual(oneBased(a.edges), { anaPrint: 1, brunoPrint: 1, ask: 4 });
  assert.ok(noAppearAt(page.story));
});

test('Rate limiter project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { clientA: 1, clientB: 3, clientC: 6, filter: 1, limiter: 1, service: 1 });
  assert.deepEqual(oneBased(a.edges), { reqA: 1, reqB: 3, reqC: 6, acquire: 1, pass: 1 });
  assert.ok(noAppearAt(page.project));
});
