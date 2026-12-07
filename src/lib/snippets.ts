import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { MineRef } from './diagram/types.ts';

const OWNER = 'jg-abreu';

function label(ref: MineRef): string {
  return `${OWNER}/${ref.repo}@${ref.commit}:${ref.path}`;
}

export function githubBlobUrl(ref: MineRef): string {
  const [start, end] = ref.lines;
  return `https://github.com/${OWNER}/${ref.repo}/blob/${ref.commit}/${ref.path}#L${start}-L${end}`;
}

function rawUrl(ref: MineRef): string {
  return `https://raw.githubusercontent.com/${OWNER}/${ref.repo}/${ref.commit}/${ref.path}`;
}

export async function fetchSnippet(
  ref: MineRef,
  opts: { fetch?: typeof fetch; cacheDir?: string } = {},
): Promise<{ code: string; url: string }> {
  const doFetch = opts.fetch ?? fetch;
  const cacheDir = resolve(process.cwd(), opts.cacheDir ?? '.cache/snippets');
  const cacheFile = resolve(cacheDir, ref.repo, ref.commit, ref.path);

  let raw: string | undefined;
  try {
    raw = await readFile(cacheFile, 'utf8');
  } catch {
    raw = undefined;
  }

  if (raw === undefined) {
    const headers: Record<string, string> = {};
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    let res: Response;
    try {
      res = await doFetch(rawUrl(ref), { headers, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      const why = e instanceof Error ? e.message.split('\n')[0] : String(e);
      throw new Error(`Snippet ${label(ref)}: network error and no cached copy (${why})`);
    }
    if (!res.ok) {
      throw new Error(`Snippet ${label(ref)}: GitHub responded HTTP ${res.status}`);
    }
    raw = await res.text();
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, raw, 'utf8');
  }

  const lines = raw.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const [start, end] = ref.lines;
  if (!(start >= 1 && end >= start)) {
    throw new Error(`Snippet ${label(ref)}: invalid line range ${start}-${end}`);
  }
  if (end > lines.length) {
    throw new Error(
      `Snippet ${label(ref)}: lines ${start}-${end} are beyond end of file (${lines.length} lines)`,
    );
  }
  const code = lines.slice(start - 1, end).join('\n');
  if (code.trim() === '') {
    throw new Error(`Snippet ${label(ref)}: lines ${start}-${end} are empty or whitespace only`);
  }
  return { code, url: githubBlobUrl(ref) };
}
