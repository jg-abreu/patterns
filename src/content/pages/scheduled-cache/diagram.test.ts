import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Scheduled cache story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { aluno: 1, painel: 1, api: 1, cache: 3 });
  assert.deepEqual(oneBased(a.edges), { pede: 1, direto: 1, busca: 3, le: 3 });
  assert.ok(noAppearAt(page.story));
});

test('Scheduled cache project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { github: 1, cache: 1, controller: 3, visitor: 3 });
  assert.deepEqual(oneBased(a.edges), { fetch: 1, read: 3, get: 3 });
  assert.ok(noAppearAt(page.project));
});
