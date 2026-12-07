import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps } from '../../../lib/diagram/step-state.ts';
import type { Diagram } from '../../../lib/diagram/types.ts';
import page from './diagram.ts';

const oneBased = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 1]));
const noAppearAt = (d: Diagram) => d.nodes.every((n) => n.appearAt === undefined) && d.edges.every((e) => e.appearAt === undefined);

test('Waitlist story: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.story);
  assert.deepEqual(oneBased(a.nodes), { aluno: 1, atelie: 1, avisos: 4, turma: 1, fila: 3, saiu: 2 });
  assert.deepEqual(oneBased(a.edges), { pede: 1, confirma: 1, enfila: 3, sobe: 4, desiste: 2, avisa: 4 });
  assert.ok(noAppearAt(page.story));
});

test('Waitlist project: each node and edge enters at the step that tells its part of the story', () => {
  const a = appearSteps(page.project);
  assert.deepEqual(oneBased(a.nodes), { student: 1, service: 1, notification: 4, confirmed: 1, waitlisted: 2, cancelled: 3 });
  assert.deepEqual(oneBased(a.edges), { request: 1, toConfirmed: 1, toWaitlist: 2, promote: 4, cancel: 3, notify: 4 });
  assert.ok(noAppearAt(page.project));
});

test('Waitlist: the student tokens move from the line to the seats in queue order', () => {
  const where = (d: Diagram, token: string) => d.steps.map((s) => s.tokens?.[token]?.at ?? s.tokens?.[token]);
  assert.deepEqual(where(page.story, 'davi'), ['turma', 'saiu', null, undefined, undefined]);
  assert.deepEqual(where(page.story, 'theo'), [undefined, undefined, 'fila', 'turma', undefined]);
  assert.deepEqual(where(page.story, 'nina'), [undefined, undefined, 'fila', 'fila', undefined]);
  assert.deepEqual(where(page.project, 'malu'), ['confirmed', undefined, 'cancelled', undefined, undefined, undefined]);
  assert.deepEqual(where(page.project, 'otto'), [undefined, 'waitlisted', undefined, 'confirmed', undefined, undefined]);
  assert.deepEqual(where(page.project, 'jade'), [undefined, 'waitlisted', undefined, 'waitlisted', undefined, undefined]);
});
