import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appearSteps, computeStepState } from './step-state.ts';
import type { Diagram } from './types.ts';

function fixture(): Diagram {
  return {
    viewBox: [400, 200],
    nodes: [
      { id: 'subject', label: { pt: 'Pedido', en: 'Order' }, sublabel: { pt: 'aberto', en: 'open' }, x: 0, y: 0, w: 100, h: 50 },
      { id: 'email', label: { pt: 'E-mail', en: 'Email' }, x: 200, y: 0, w: 100, h: 50 },
      { id: 'stock', label: { pt: 'Estoque', en: 'Stock' }, x: 200, y: 100, w: 100, h: 50 },
    ],
    edges: [
      { id: 'e1', from: 'subject', to: 'email' },
      { id: 'e2', from: 'subject', to: 'stock' },
    ],
    steps: [
      {
        title: { pt: 'Inscrição', en: 'Subscribe' },
        text: { pt: 'texto 1', en: 'text 1' },
        nodes: { subject: 'active' },
        edges: { e1: 'static' },
        code: { theory: [1, 2], mine: [3] },
      },
      {
        title: { pt: 'Muda', en: 'Change' },
        text: { pt: 'texto 2', en: 'text 2' },
        nodes: { subject: 'active', email: 'dim' },
        edges: { e1: 'flow', e2: 'flow' },
        labels: { subject: { pt: 'pago', en: 'paid' } },
        code: { theory: [4] },
      },
      {
        title: { pt: 'Reage', en: 'React' },
        text: { pt: 'texto 3', en: 'text 3' },
        nodes: { email: 'done', stock: 'done' },
        code: { mine: [5, 6] },
      },
    ],
    code: { theory: { lang: 'java', source: 'a\nb\nc\nd\n' } },
  };
}

test('first step cannot go back; last step cannot go forward', () => {
  const d = fixture();
  const first = computeStepState(d, 0, 'pt', 'theory');
  assert.equal(first.canPrev, false);
  assert.equal(first.canNext, true);
  const last = computeStepState(d, 2, 'pt', 'theory');
  assert.equal(last.canPrev, true);
  assert.equal(last.canNext, false);
});

test('nodes and edges not mentioned in the step are idle', () => {
  const s = computeStepState(fixture(), 0, 'pt', 'theory');
  assert.deepEqual(s.nodes, { subject: 'active', email: 'idle', stock: 'idle' });
  assert.deepEqual(s.edges, { e1: 'static', e2: 'idle' });
  const last = computeStepState(fixture(), 2, 'pt', 'theory');
  assert.deepEqual(last.nodes, { subject: 'idle', email: 'done', stock: 'done' });
  assert.deepEqual(last.edges, { e1: 'idle', e2: 'idle' });
});

test('labels start from the sublabel and a change persists into later steps', () => {
  const d = fixture();
  assert.equal(computeStepState(d, 0, 'pt', 'theory').nodeLabels.subject, 'aberto');
  assert.equal(computeStepState(d, 1, 'pt', 'theory').nodeLabels.subject, 'pago');
  assert.equal(computeStepState(d, 2, 'pt', 'theory').nodeLabels.subject, 'pago');
  assert.equal(computeStepState(d, 2, 'en', 'theory').nodeLabels.subject, 'paid');
});

test('lines come from the active tab, and a missing list is empty', () => {
  const d = fixture();
  assert.deepEqual(computeStepState(d, 0, 'pt', 'theory').lines, [1, 2]);
  assert.deepEqual(computeStepState(d, 0, 'pt', 'mine').lines, [3]);
  assert.deepEqual(computeStepState(d, 1, 'pt', 'mine').lines, []);
  assert.deepEqual(computeStepState(d, 2, 'pt', 'theory').lines, []);
});

test('an index out of range is clamped', () => {
  const d = fixture();
  const s = computeStepState(d, 99, 'pt', 'mine');
  assert.equal(s.title, 'Reage');
  assert.deepEqual(s.lines, [5, 6]);
  assert.equal(s.canNext, false);
  assert.equal(computeStepState(d, -3, 'pt', 'theory').title, 'Inscrição');
});

test('text follows the locale', () => {
  const s = computeStepState(fixture(), 1, 'en', 'theory');
  assert.equal(s.title, 'Change');
  assert.equal(s.text, 'text 2');
});

function motionFixture(): Diagram {
  const d = fixture();
  d.tokens = [
    { id: 't1', label: { pt: 'Ana', en: 'Ann' } },
    { id: 't2', label: { pt: 'Bia', en: 'Bea' } },
    { id: 't3', label: { pt: 'Caio', en: 'Cal' } },
  ];
  d.steps[0].tokens = { t1: { at: 'email' } };
  d.steps[1].tokens = { t2: { at: 'stock', slot: 2 } };
  d.steps[1].messages = [
    { edge: 'e2', wave: 1 },
    { edge: 'e1', label: { pt: 'oi', en: 'hi' }, reverse: true },
    { edge: 'e2', label: { pt: 'b', en: 'b' }, wave: 1 },
  ];
  d.steps[2].tokens = { t1: null };
  return d;
}

test('a token placed in step 1 stays in step 3 when not mentioned', () => {
  const d = motionFixture();
  d.steps[2].tokens = undefined;
  assert.deepEqual(computeStepState(d, 0, 'pt', 'theory').tokens.t1, { at: 'email', slot: 0 });
  assert.deepEqual(computeStepState(d, 2, 'pt', 'theory').tokens.t1, { at: 'email', slot: 0 });
  assert.deepEqual(computeStepState(d, 2, 'pt', 'theory').tokens.t2, { at: 'stock', slot: 2 });
});

test('null hides a token and a token never mentioned is null', () => {
  const d = motionFixture();
  const s = computeStepState(d, 2, 'pt', 'theory');
  assert.equal(s.tokens.t1, null);
  assert.equal(s.tokens.t3, null);
  assert.equal(computeStepState(d, 0, 'pt', 'theory').tokens.t2, null);
});

test('messages are only the current step, stably sorted by wave, with defaults', () => {
  const d = motionFixture();
  assert.deepEqual(computeStepState(d, 0, 'pt', 'theory').messages, []);
  assert.deepEqual(computeStepState(d, 2, 'pt', 'theory').messages, []);
  assert.deepEqual(computeStepState(d, 1, 'en', 'theory').messages, [
    { edge: 'e1', label: 'hi', reverse: true, wave: 0 },
    { edge: 'e2', label: '', reverse: false, wave: 1 },
    { edge: 'e2', label: 'b', reverse: false, wave: 1 },
  ]);
});

test('a node and an edge with the same id do not collide', () => {
  const d = fixture();
  d.edges.push({ id: 'subject', from: 'email', to: 'stock', label: { pt: 'aresta', en: 'edge' } });
  const s = computeStepState(d, 1, 'pt', 'theory');
  assert.equal(s.nodeLabels.subject, 'pago');
  assert.equal(s.edgeLabels.subject, 'aresta');
});

// Progressive reveal (spec 7.8 item 7). Four steps; ids are first cited as noted.
function revealFixture(): Diagram {
  const step = (n: number, extra: Partial<Diagram['steps'][number]> = {}) => ({
    title: { pt: `P${n}`, en: `S${n}` },
    text: { pt: 't', en: 't' },
    code: {},
    ...extra,
  });
  return {
    viewBox: [400, 300],
    nodes: [
      { id: 'a', label: { pt: 'A', en: 'A' }, x: 0, y: 0, w: 100, h: 50 },
      { id: 'b', label: { pt: 'B', en: 'B' }, x: 200, y: 0, w: 100, h: 50 },
      { id: 'c', label: { pt: 'C', en: 'C' }, x: 0, y: 200, w: 100, h: 50 },
      { id: 'd', label: { pt: 'D', en: 'D' }, x: 200, y: 200, w: 100, h: 50 },
      { id: 'lonely', label: { pt: 'L', en: 'L' }, x: 300, y: 100, w: 80, h: 50 },
    ],
    edges: [
      { id: 'ab', from: 'a', to: 'b' },
      { id: 'cd', from: 'c', to: 'd' },
      { id: 'ad', from: 'a', to: 'd' },
    ],
    steps: [
      step(1, { nodes: { a: 'active' } }),
      step(2, { messages: [{ edge: 'ab' }] }),
      step(3, { labels: { c: { pt: 'x', en: 'x' } } }),
      step(4),
    ],
    code: { theory: { lang: 'java', source: 'x\n' } },
  };
}

test('appearSteps: a node first cited in step 3 enters at index 2', () => {
  assert.equal(appearSteps(revealFixture()).nodes.c, 2);
});

test('appearSteps: a node joined to an edge cited in step 2 enters in step 2', () => {
  // b is never cited itself, but the message on ab (step 2) brings it in.
  assert.equal(appearSteps(revealFixture()).nodes.b, 1);
  assert.equal(appearSteps(revealFixture()).edges.ab, 1);
});

test('appearSteps: an edge cited in step 2 waits for a node that only enters in step 3', () => {
  const d = revealFixture();
  d.nodes[1].appearAt = 3; // b
  const a = appearSteps(d);
  assert.equal(a.nodes.b, 2);
  assert.equal(a.edges.ab, 2);
});

test('appearSteps: never-cited elements enter in the last step', () => {
  const a = appearSteps(revealFixture());
  assert.equal(a.nodes.lonely, 3);
  assert.equal(a.edges.cd, 3);
  assert.equal(a.edges.ad, 3);
  assert.equal(a.nodes.d, 3);
});

test('appearSteps: appearAt (1-based) overrides the computed step', () => {
  const d = revealFixture();
  d.nodes[0].appearAt = 2; // a is cited in step 1
  d.edges[1].appearAt = 3; // cd is never cited
  d.nodes[2].appearAt = 1; // c: own override wins over its label in step 3
  const a = appearSteps(d);
  assert.equal(a.nodes.a, 1);
  assert.equal(a.edges.cd, 2);
  assert.equal(a.nodes.c, 0);
});

test('appearSteps: a token placed in a node brings it in', () => {
  const d = revealFixture();
  d.tokens = [{ id: 't', label: { pt: 'T', en: 'T' } }];
  d.steps[1].tokens = { t: { at: 'lonely' } };
  assert.equal(appearSteps(d).nodes.lonely, 1);
});

test('visible: a node first cited in step 3 is hidden in steps 1-2 and shown in 3-4', () => {
  const d = revealFixture();
  const seen = [0, 1, 2, 3].map((i) => computeStepState(d, i, 'pt', 'theory').visible.nodes.c);
  assert.deepEqual(seen, [false, false, true, true]);
  assert.equal(computeStepState(d, 0, 'pt', 'theory').visible.nodes.a, true);
  assert.equal(computeStepState(d, 0, 'pt', 'theory').visible.edges.ab, false);
});

test('visible: the last step shows everything, even an appearAt override pointing elsewhere', () => {
  const d = revealFixture();
  const s = computeStepState(d, 3, 'pt', 'theory');
  assert.ok(Object.values(s.visible.nodes).every(Boolean));
  assert.ok(Object.values(s.visible.edges).every(Boolean));
  assert.deepEqual(Object.keys(s.visible.nodes).sort(), ['a', 'b', 'c', 'd', 'lonely']);
  assert.deepEqual(Object.keys(s.visible.edges).sort(), ['ab', 'ad', 'cd']);
});

test('appearSteps: a node is never pulled in by an edge that itself enters later', () => {
  // Review counter-example: a never cited, b forced to step 3, ab carries a message in step 1.
  const d = revealFixture();
  d.steps[0].nodes = {};
  d.steps[1].messages = [];
  d.steps[0].messages = [{ edge: 'ab' }];
  d.nodes[1].appearAt = 3; // b
  const a = appearSteps(d);
  assert.equal(a.edges.ab, 2);
  assert.equal(a.nodes.a, 2, 'a enters with ab, not before it');
  const s0 = computeStepState(d, 0, 'pt', 'theory');
  assert.equal(s0.visible.nodes.a, false);
});
