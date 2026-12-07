import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('DB queue story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), {
    coach: 1, app: 1, gateway: 1, workerA: 4, workerB: 4, pendente: 3, enviando: 4, enviado: 5, falhou: 5,
  });
  assert.deepEqual(oneBased(a.edges), {
    cancel: 1, direct: 1, insert: 3, claimA: 4, claimB: 4, take: 4, sms: 5, ok: 5, back: 5, giveUp: 5,
  });
  assert.ok(noAppearAt(page.story));
});

test('DB queue project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), {
    visitor: 1, api: 1, smtp: 3, workerA: 2, workerB: 2, pending: 1, sending: 2, sent: 3, failed: 6,
  });
  assert.deepEqual(oneBased(a.edges), {
    post: 1, insert: 1, claimA: 2, claimB: 2, take: 2, send: 3, ok: 3, back: 4, giveUp: 6,
  });
  assert.ok(noAppearAt(page.project));
});

test('DB queue: the message tokens move through the real statuses', () => {
  const where = (d: Diagram, token: string) => d.steps.map((s) => s.tokens?.[token]?.at);
  assert.deepEqual(where(page.story, 'leo'), [undefined, undefined, 'pendente', 'enviando', 'enviado']);
  assert.deepEqual(where(page.story, 'duda'), [undefined, undefined, 'pendente', 'enviando', 'pendente']);
  assert.deepEqual(where(page.story, 'gabi'), [undefined, undefined, 'pendente', undefined, undefined]);
  assert.deepEqual(where(page.project, 'm7'), ['pending', 'sending', 'sent', undefined, undefined, undefined]);
  assert.deepEqual(where(page.project, 'm8'), ['pending', 'sending', undefined, 'pending', 'sending', 'failed']);
});
