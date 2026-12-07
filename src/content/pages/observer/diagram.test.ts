import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import diagram from './diagram.ts';

test('Observer: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(diagram);
  const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
  assert.deepEqual(oneBased(a.nodes), { cache: 1, visitor: 1, service: 2, events: 3 });
  assert.deepEqual(oneBased(a.edges), { serve: 1, publish: 3, deliver: 4, read: 5 });
  assert.ok(diagram.nodes.every((n) => n.appearAt === undefined) && diagram.edges.every((e) => e.appearAt === undefined));
});
