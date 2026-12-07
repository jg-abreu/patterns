import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Strategy story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { table: 1, bill: 1, equal: 4, consumption: 4, birthday: 5 });
  assert.deepEqual(oneBased(a.edges), { close: 1, useEqual: 4, useConsumption: 4, useBirthday: 5 });
  assert.ok(noAppearAt(page.story));
});

test('Strategy project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { controller: 1, service: 1, model: 1, gemini: 3, mock: 4, other: 5 });
  assert.deepEqual(oneBased(a.edges), { ask: 1, generate: 1, useGemini: 3, useMock: 4, useOther: 5 });
  assert.ok(noAppearAt(page.project));
});
