import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Chain of Responsibility story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { fan: 1, gate: 1, turnstile: 2, ticket: 4, bag: 4, half: 4 });
  assert.deepEqual(oneBased(a.edges), { arrive: 1, release: 2, toTicket: 4, toBag: 4, toHalf: 4, toTurnstile: 4 });
  assert.ok(noAppearAt(page.story));
});

test('Chain of Responsibility project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), {
    client: 1,
    jwt: 1,
    authz: 3,
    controller: 4,
    entry: 5,
    visitor: 6,
    assistantFilter: 6,
    assistantController: 6,
  });
  assert.deepEqual(oneBased(a.edges), { request: 1, pass: 3, handle: 4, deny: 5, unauthorized: 5, ask: 6, forward: 6 });
  assert.ok(noAppearAt(page.project));
});
