import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Repository story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { recepcao: 1, lembrete: 2, repo: 4, banco: 1 });
  assert.deepEqual(oneBased(a.edges), { sqlRecepcao: 1, sqlLembrete: 2, askRecepcao: 4, askLembrete: 4, query: 4 });
  assert.ok(noAppearAt(page.story));
});

test('Repository project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { student: 1, controller: 1, dto: 5, service: 1, repo: 2, db: 3, test: 6 });
  assert.deepEqual(oneBased(a.edges), { http: 1, call: 1, ask: 2, sql: 3, map: 5, mock: 6 });
  assert.ok(noAppearAt(page.project));
});
