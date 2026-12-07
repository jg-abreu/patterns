import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('State story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { app: 1, grill: 1, confirmada: 1, naFila: 1, cancelada: 2 });
  assert.deepEqual(oneBased(a.edges), { call: 1, promote: 1, cancelConfirmed: 2, cancelWaiting: 2 });
  assert.ok(noAppearAt(page.story));
});

test('State project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { student: 1, service: 1, confirmed: 1, waitlisted: 1, cancelled: 2, rejected: 6 });
  assert.deepEqual(oneBased(a.edges), { request: 1, promote: 1, cancelConfirmed: 2, cancelWaiting: 2 });
  assert.ok(noAppearAt(page.project));
});

test('State: the moving reservation and enrollment tokens sit in the state boxes', () => {
  const where = (d: Diagram, token: string) => d.steps.map((s) => s.tokens?.[token]?.at);
  assert.deepEqual(where(page.story, 'marina'), ['confirmada', 'cancelada', 'confirmada', 'cancelada', undefined]);
  assert.deepEqual(where(page.story, 'rui'), ['naFila', undefined, undefined, 'confirmada', undefined]);
  assert.deepEqual(where(page.project, 'bia'), ['confirmed', undefined, 'cancelled', undefined, undefined, undefined]);
  assert.deepEqual(where(page.project, 'caio'), ['waitlisted', undefined, undefined, 'confirmed', undefined, undefined]);
});
