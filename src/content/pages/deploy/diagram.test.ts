import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Deploy story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { voluntaria: 1, servidor: 1, visitante: 1, ci: 3 });
  assert.deepEqual(oneBased(a.edges), { ftp: 1, visita: 1, push: 3, release: 4 });
  assert.ok(noAppearAt(page.story));
});

test('Deploy project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { repo: 1, actions: 1, nginx: 3, visitor: 5, cloudflare: 5, apiA: 6, apiB: 6 });
  assert.deepEqual(oneBased(a.edges), { push: 1, rsync: 3, get: 5, origin: 5, toA: 6, toB: 6 });
  assert.ok(noAppearAt(page.project));
});

test('Deploy project: the build output moves from Actions to the server and replaces the live copy', () => {
  const where = page.project.steps.map((s) => s.tokens?.dist);
  assert.deepEqual(where[1], { at: 'actions' });
  assert.deepEqual(where[3], { at: 'nginx', slot: 1 });
  assert.equal(page.project.steps[4].tokens?.live, null);
  assert.equal(page.project.code.mine?.lang, 'yaml');
});
