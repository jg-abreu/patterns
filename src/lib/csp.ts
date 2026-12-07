import { createHash } from 'node:crypto';

/**
 * CSP source for an inline <script> or <style> body, for Astro.csp.insertScriptHash/insertStyleHash.
 * Astro hashes the scripts and styles it processes, but not `is:inline` ones: each of those
 * registers its own hash, so the policy allows exactly that text and nothing else inline.
 */
export function cspHash(body: string): `sha256-${string}` {
	return `sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}`;
}
