import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchSnippet, githubBlobUrl } from './snippets.ts';
import type { MineRef } from './diagram/types.ts';

const COMMIT = '98e2ddbb47a6c31080db78c0a47aa60650588421';
const ref: MineRef = { repo: 'portfolio', path: 'api/X.java', commit: COMMIT, lines: [3, 5], lang: 'java' };
const RAW = `https://raw.githubusercontent.com/jg-abreu/portfolio/${COMMIT}/api/X.java`;
const twenty = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);

let dir: string;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'snippets-test-'));
});
after(async () => {
  await rm(dir, { recursive: true, force: true });
});

function fakeFetch(body: string, status = 200) {
  const calls: string[] = [];
  const fn = (async (url: string | URL | Request) => {
    calls.push(String(url));
    return new Response(body, { status });
  }) as typeof fetch;
  return { fn, calls };
}

async function freshDir() {
  return mkdtemp(join(dir, 'c-'));
}

test('githubBlobUrl builds the pinned blob link', () => {
  assert.equal(
    githubBlobUrl({ ...ref, lines: [11, 64] }),
    `https://github.com/jg-abreu/portfolio/blob/${COMMIT}/api/X.java#L11-L64`,
  );
});

test('slices inclusive lines, no trailing newline, and requests the raw URL', async () => {
  const f = fakeFetch(twenty.join('\n') + '\n');
  const out = await fetchSnippet(ref, { fetch: f.fn, cacheDir: await freshDir() });
  assert.equal(out.code, 'line 3\nline 4\nline 5');
  assert.equal(out.url, githubBlobUrl(ref));
  assert.deepEqual(f.calls, [RAW]);
});

test('second call is served from cache', async () => {
  const cacheDir = await freshDir();
  const f = fakeFetch(twenty.join('\n'));
  await fetchSnippet(ref, { fetch: f.fn, cacheDir });
  const again = await fetchSnippet(ref, { fetch: f.fn, cacheDir });
  assert.equal(f.calls.length, 1);
  assert.equal(again.code, 'line 3\nline 4\nline 5');
});

test('404 rejects with repo, path and commit', async () => {
  const f = fakeFetch('Not Found', 404);
  await assert.rejects(
    fetchSnippet(ref, { fetch: f.fn, cacheDir: await freshDir() }),
    (e: Error) =>
      e.message.includes(`jg-abreu/portfolio@${COMMIT}:api/X.java`) && !e.message.includes('\n'),
  );
});

test('404 does not populate the cache', async () => {
  const cacheDir = await freshDir();
  await assert.rejects(fetchSnippet(ref, { fetch: fakeFetch('x', 404).fn, cacheDir }));
  const ok = fakeFetch(twenty.join('\n'));
  await fetchSnippet(ref, { fetch: ok.fn, cacheDir });
  assert.equal(ok.calls.length, 1);
});

test('range past end of file rejects without partial slice', async () => {
  const f = fakeFetch(twenty.join('\n') + '\n');
  await assert.rejects(
    fetchSnippet({ ...ref, lines: [18, 25] }, { fetch: f.fn, cacheDir: await freshDir() }),
    (e: Error) =>
      e.message.includes('beyond end of file') &&
      e.message.includes(`jg-abreu/portfolio@${COMMIT}:api/X.java`),
  );
});

test('network failure with empty cache rejects mentioning network', async () => {
  const boom = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  await assert.rejects(
    fetchSnippet(ref, { fetch: boom, cacheDir: await freshDir() }),
    (e: Error) =>
      /network/.test(e.message) && e.message.includes(`jg-abreu/portfolio@${COMMIT}:api/X.java`),
  );
});

test('CRLF files are sliced without \\r', async () => {
  const f = fakeFetch(twenty.join('\r\n') + '\r\n');
  const out = await fetchSnippet(ref, { fetch: f.fn, cacheDir: await freshDir() });
  assert.equal(out.code, 'line 3\nline 4\nline 5');
  assert.ok(!out.code.includes('\r'));
});

test('a slice that is empty or whitespace-only rejects with repo, commit and path', async () => {
  const body = ['a', '', '   ', '\t', 'b'].join('\n');
  for (const lines of [[2, 2], [2, 4]] as const) {
    await assert.rejects(
      fetchSnippet({ ...ref, lines: [...lines] }, { fetch: fakeFetch(body).fn, cacheDir: await freshDir() }),
      (e: Error) => /empty/.test(e.message) && e.message.includes(`jg-abreu/portfolio@${COMMIT}:api/X.java`),
    );
  }
});
