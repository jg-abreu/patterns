import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDiagram, validatePage } from './validate.ts';
import type { Diagram, PageDiagrams } from './types.ts';

const COMMIT = 'a'.repeat(40);

function fixture(): Diagram {
  return {
    viewBox: [400, 300],
    nodes: [
      { id: 'a', label: { pt: 'A', en: 'A' }, x: 0, y: 0, w: 100, h: 50 },
      { id: 'b', label: { pt: 'B', en: 'B' }, x: 200, y: 0, w: 100, h: 50 },
    ],
    edges: [{ id: 'e1', from: 'a', to: 'b' }],
    steps: [
      {
        title: { pt: 'Um', en: 'One' },
        text: { pt: 'texto', en: 'text' },
        nodes: { a: 'active' },
        edges: { e1: 'idle' },
        code: { theory: [1], mine: [1] },
      },
      {
        title: { pt: 'Dois', en: 'Two' },
        text: { pt: 'texto', en: 'text' },
        nodes: { b: 'active' },
        edges: { e1: 'flow' },
        labels: { b: { pt: 'x', en: 'x' } },
        code: { theory: [5], mine: [5] },
      },
    ],
    code: {
      theory: { lang: 'java', source: 'l1\nl2\nl3\nl4\nl5\n' },
      mine: { repo: 'portfolio', path: 'src/x.ts', commit: COMMIT, lines: [10, 14], lang: 'ts' },
    },
  };
}

const run = (mut: (d: Diagram) => void) => {
  const d = fixture();
  mut(d);
  return validateDiagram(d, 'demo');
};

test('valid fixture has no errors', () => {
  assert.deepEqual(validateDiagram(fixture(), 'demo'), []);
});

test('edge with unknown from node', () => {
  const errs = run((d) => { d.edges[0].from = 'x'; });
  assert.ok(errs.some((e) => e.startsWith('demo: ') && e.includes('edge "e1"') && e.includes('"x"')), errs.join('\n'));
});

test('step referencing unknown node', () => {
  const errs = run((d) => { d.steps[1].nodes = { ghost: 'active' }; });
  assert.ok(errs.some((e) => e.includes('step 2') && e.includes('ghost')), errs.join('\n'));
});

test('step with empty en title', () => {
  const errs = run((d) => { d.steps[0].title = { pt: 'A', en: '' }; });
  assert.ok(errs.some((e) => e.includes('step 1') && e.includes('en')), errs.join('\n'));
});

test('theory line out of range', () => {
  const errs = run((d) => { d.steps[0].code.theory = [6]; });
  assert.ok(errs.some((e) => e.includes('theory line 6')), errs.join('\n'));
});

test('mine line out of range', () => {
  const errs = run((d) => { d.steps[0].code.mine = [6]; });
  assert.ok(errs.some((e) => e.includes('mine line 6')), errs.join('\n'));
});

test('mine used without code.mine', () => {
  const errs = run((d) => { delete d.code.mine; });
  assert.ok(errs.length > 0 && errs.some((e) => e.includes('mine')), errs.join('\n'));
});

test('empty steps', () => {
  assert.ok(run((d) => { d.steps = []; }).length > 0);
});

test('duplicate node ids', () => {
  const errs = run((d) => { d.nodes[1].id = 'a'; });
  assert.ok(errs.some((e) => e.includes('duplicate') && e.includes('"a"')), errs.join('\n'));
});

test('commit must be 40-hex', () => {
  const errs = run((d) => { d.code.mine!.commit = 'main'; });
  assert.ok(errs.some((e) => e.includes('40-hex')), errs.join('\n'));
});

test('inverted lines range', () => {
  assert.ok(run((d) => { d.code.mine!.lines = [20, 10]; }).length > 0);
});

test('step labeling an unknown id is an error', () => {
  const errs = run((d) => { d.steps[1].labels = { nope: { pt: 'x', en: 'x' } }; });
  assert.ok(errs.some((e) => e.includes('step 2') && e.includes('"nope"')), errs.join('\n'));
});

test('step labels keyed by an edge id is an error', () => {
  const errs = run((d) => { d.steps[1].labels = { e1: { pt: 'x', en: 'x' } }; });
  assert.ok(errs.some((e) => e.includes('step 2') && e.includes('labels unknown node "e1"')), errs.join('\n'));
});

test('accumulates multiple errors', () => {
  const errs = run((d) => { d.edges[0].from = 'x'; d.code.mine!.commit = 'main'; d.steps[0].code.theory = [9]; });
  assert.ok(errs.length >= 3, errs.join('\n'));
});

const tok = (d: Diagram) => {
  d.tokens = [{ id: 't1', label: { pt: 'Ana', en: 'Ann' } }];
};

test('message with unknown edge', () => {
  const errs = run((d) => { d.steps[1].messages = [{ edge: 'nope' }]; });
  assert.ok(errs.some((e) => e.includes('step 2') && e.includes('nope')), errs.join('\n'));
});

test('message wave negative or non-integer', () => {
  for (const wave of [-1, 1.5]) {
    const errs = run((d) => { d.steps[1].messages = [{ edge: 'e1', wave }]; });
    assert.ok(errs.some((e) => e.includes('step 2') && e.includes('wave')), errs.join('\n'));
  }
});

test('valid message and tokens pass', () => {
  const errs = run((d) => {
    tok(d);
    d.nodes[0].h = 110;
    d.steps[0].tokens = { t1: { at: 'a', slot: 0 } };
    d.steps[1].tokens = { t1: null };
    d.steps[1].messages = [{ edge: 'e1', label: { pt: 'x', en: 'x' }, wave: 2, reverse: true }];
  });
  assert.deepEqual(errs, []);
});

test('duplicate token id', () => {
  const errs = run((d) => { tok(d); d.tokens!.push({ id: 't1', label: { pt: 'B', en: 'B' } }); });
  assert.ok(errs.some((e) => e.includes('duplicate token id "t1"')), errs.join('\n'));
});

test('token label without en', () => {
  const errs = run((d) => { d.tokens = [{ id: 't1', label: { pt: 'Ana', en: '' } }]; });
  assert.ok(errs.some((e) => e.includes('token "t1"') && e.includes('en')), errs.join('\n'));
});

test('step positions an undeclared token', () => {
  const errs = run((d) => { tok(d); d.steps[0].tokens = { ghost: { at: 'a' } }; });
  assert.ok(errs.some((e) => e.includes('step 1') && e.includes('ghost')), errs.join('\n'));
});

test('token at is not a node id', () => {
  const errs = run((d) => { tok(d); d.steps[0].tokens = { t1: { at: 'e1' } }; });
  assert.ok(errs.some((e) => e.includes('step 1') && e.includes('"e1"')), errs.join('\n'));
});

test('token slot negative or non-integer', () => {
  for (const slot of [-1, 0.5]) {
    const errs = run((d) => { tok(d); d.steps[0].tokens = { t1: { at: 'a', slot } }; });
    assert.ok(errs.some((e) => e.includes('step 1') && e.includes('slot')), errs.join('\n'));
  }
});

test('node too short for tokens', () => {
  const errs = run((d) => { tok(d); d.steps[0].tokens = { t1: { at: 'a' } }; });
  assert.ok(errs.some((e) => e.includes('node "a" too short for tokens (min h 110)')), errs.join('\n'));
  const ok = run((d) => { tok(d); d.nodes[0].h = 110; d.steps[0].tokens = { t1: { at: 'a' } }; });
  assert.deepEqual(ok, []);
  const sub = run((d) => { tok(d); d.nodes[0].h = 120; d.nodes[0].sublabel = { pt: 'x', en: 'x' }; d.steps[0].tokens = { t1: { at: 'a' } }; });
  assert.ok(sub.some((e) => e.includes('min h 128')), sub.join('\n'));
});

test('two visible tokens sharing a slot', () => {
  const errs = run((d) => {
    tok(d);
    d.tokens!.push({ id: 't2', label: { pt: 'B', en: 'B' } });
    d.nodes[0].h = 100;
    d.steps[0].tokens = { t1: { at: 'a', slot: 1 } };
    d.steps[1].tokens = { t2: { at: 'a', slot: 1 } };
  });
  assert.ok(errs.some((e) => e.includes('step 2') && e.includes('node "a"') && e.includes('slot 1')), errs.join('\n'));
  assert.ok(!errs.some((e) => e.includes('step 1 node')), errs.join('\n'));
});

test('viewBox aspect outside 1.2–1.6', () => {
  const flat = run((d) => { d.viewBox = [600, 280]; });
  assert.ok(flat.includes('demo: viewBox aspect 2.14 outside 1.2–1.6'), flat.join('\n'));
  assert.deepEqual(run((d) => { d.viewBox = [600, 400]; }), []);
  assert.deepEqual(run((d) => { d.viewBox = [600, 500]; }), []);
  const tall = run((d) => { d.viewBox = [400, 400]; });
  assert.ok(tall.includes('demo: viewBox aspect 1.00 outside 1.2–1.6'), tall.join('\n'));
});

test('appearAt must be an integer between 1 and the number of steps', () => {
  for (const bad of [0, 3, 1.5, -1]) {
    const errs = run((d) => { d.nodes[0].appearAt = bad; });
    assert.ok(errs.some((e) => e.includes('node "a"') && e.includes('appearAt')), `${bad}: ${errs.join('\n')}`);
    const edgeErrs = run((d) => { d.edges[0].appearAt = bad; });
    assert.ok(edgeErrs.some((e) => e.includes('edge "e1"') && e.includes('appearAt')), `${bad}: ${edgeErrs.join('\n')}`);
  }
  assert.deepEqual(run((d) => { d.nodes[1].appearAt = 1; d.edges[0].appearAt = 1; }), []);
});

test('an edge cannot appear before one of its nodes', () => {
  const errs = run((d) => { d.nodes[1].appearAt = 2; d.edges[0].appearAt = 1; });
  assert.ok(errs.some((e) => e.includes('edge "e1"') && e.includes('appearAt') && e.includes('"b"')), errs.join('\n'));
});

test('appearAt cannot be later than a citation of the element (every citation kind)', () => {
  // Fixture: a cited in step 1, b in step 2, e1 in steps 1 and 2.
  const cases: [string, (d: Diagram) => void, string, string][] = [
    ['node state', (d) => { d.nodes[0].appearAt = 2; }, 'node "a"', 'step 1'],
    ['label', (d) => { d.nodes[0].appearAt = 2; d.steps[0].nodes = {}; d.steps[0].labels = { a: { pt: 'y', en: 'y' } }; }, 'node "a"', 'step 1'],
    ['tokens.at', (d) => {
      d.nodes[0].h = 120;
      d.nodes[0].appearAt = 2;
      d.steps[0].nodes = {};
      d.tokens = [{ id: 't', label: { pt: 'T', en: 'T' } }];
      d.steps[0].tokens = { t: { at: 'a' } };
    }, 'node "a"', 'step 1'],
    ['edge state', (d) => { d.edges[0].appearAt = 2; d.nodes[1].appearAt = 2; }, 'edge "e1"', 'step 1'],
    ['message', (d) => {
      d.steps[0].edges = {};
      d.steps[0].messages = [{ edge: 'e1' }];
      d.edges[0].appearAt = 2;
    }, 'edge "e1"', 'step 1'],
    ['edge pulled late by a node', (d) => { d.nodes[1].appearAt = 2; }, 'edge "e1"', 'step 1'],
  ];
  for (const [name, mut, who, where] of cases) {
    const errs = run(mut);
    assert.ok(
      errs.some((e) => e.startsWith('demo: ') && e.includes(who) && e.includes(where) && e.includes('before it enters')),
      `${name}: ${errs.join('\n')}`,
    );
  }
});

// Two chapters per page (spec 4 and 7.2): the story has only theory code, the project only mine.
function pageFixture(): PageDiagrams {
  const story = fixture();
  delete story.code.mine;
  for (const s of story.steps) delete s.code.mine;
  const project = fixture();
  delete project.code.theory;
  for (const s of project.steps) delete s.code.theory;
  return { story, project };
}

const runPage = (mut: (p: PageDiagrams) => void) => {
  const p = pageFixture();
  mut(p);
  return validatePage(p, 'demo');
};

test('validatePage accepts a valid story and project pair', () => {
  assert.deepEqual(validatePage(pageFixture(), 'demo'), []);
});

test('validatePage: the story cannot have code.mine', () => {
  const errs = runPage((p) => { p.story.code.mine = { repo: 'portfolio', path: 'src/x.ts', commit: COMMIT, lines: [10, 14], lang: 'ts' }; });
  assert.ok(errs.some((e) => e.startsWith('demo/story: ') && e.includes('code.mine')), errs.join('\n'));
});

test('validatePage: a story step cannot use code.mine', () => {
  const errs = runPage((p) => { p.story.steps[1].code.mine = [1]; });
  assert.ok(errs.some((e) => e.startsWith('demo/story: ') && e.includes('step 2') && e.includes('code.mine')), errs.join('\n'));
});

test('validatePage: the story needs code.theory', () => {
  const errs = runPage((p) => { delete p.story.code.theory; for (const s of p.story.steps) delete s.code.theory; });
  assert.ok(errs.some((e) => e.startsWith('demo/story: ') && e.includes('code.theory')), errs.join('\n'));
});

test('validatePage: the project needs code.mine', () => {
  const errs = runPage((p) => { delete p.project.code.mine; for (const s of p.project.steps) delete s.code.mine; });
  assert.ok(errs.some((e) => e.startsWith('demo/project: ') && e.includes('code.mine')), errs.join('\n'));
});

test('validatePage: a project step cannot use code.theory', () => {
  const errs = runPage((p) => { p.project.steps[0].code.theory = [1]; });
  assert.ok(errs.some((e) => e.startsWith('demo/project: ') && e.includes('step 1') && e.includes('code.theory')), errs.join('\n'));
});

test('validatePage: the project cannot have code.theory', () => {
  const errs = runPage((p) => { p.project.code.theory = { lang: 'java', source: 'x\n' }; });
  assert.ok(errs.some((e) => e.startsWith('demo/project: ') && e.includes('code.theory')), errs.join('\n'));
});

test('validatePage: each chapter reports its own errors with its prefix', () => {
  const errs = runPage((p) => { p.story.edges[0].from = 'x'; p.project.nodes[1].id = 'a'; });
  assert.ok(errs.some((e) => e.startsWith('demo/story: ') && e.includes('edge "e1"')), errs.join('\n'));
  assert.ok(errs.some((e) => e.startsWith('demo/project: ') && e.includes('duplicate node id "a"')), errs.join('\n'));
  assert.ok(errs.every((e) => e.startsWith('demo/story: ') || e.startsWith('demo/project: ')), errs.join('\n'));
});

test('validatePage: a module that is not { story, project } is an error, not a crash', () => {
  const errs = validatePage(fixture() as unknown as PageDiagrams, 'demo');
  assert.ok(errs.some((e) => e.startsWith('demo: ') && e.includes('story') && e.includes('project')), errs.join('\n'));
});

test('validateDiagram: a diagram without code.theory skips the theory line check', () => {
  const errs = run((d) => { delete d.code.theory; for (const s of d.steps) delete s.code.theory; });
  assert.deepEqual(errs, []);
  const used = run((d) => { delete d.code.theory; });
  assert.ok(used.some((e) => e.includes('step 1') && e.includes('code.theory')), used.join('\n'));
});
