# patterns

Bilingual (EN/PT) static site that explains design patterns and system design with step-by-step animated
diagrams: first a short story, then the same idea in the real code of my projects.

**Live:** https://patterns.joaoabreu.dev · **Stack:** Astro 7 · TypeScript · MDX · Node 24

## What it does

Each page takes one idea and walks through it in steps, in English and in Portuguese. The ten pages so far:

- **Design patterns:** Chain of Responsibility, Observer, Repository, State, Strategy
- **System design:** Rate limiter, Database queue with retry, Scheduled cache, Waitlist with promotion, Static site deploy with an API behind a proxy

## Run it

| Command | Action |
| --- | --- |
| `npm ci` | Install dependencies (Node 24) |
| `npm run dev` | Dev server at `localhost:4321` |
| `npm test` | Unit tests (`node --test`) |
| `npm run check` | Type-check Astro and TS files |
| `npm run build` | Tests, type-check, static build into `dist/`, then the CSP check |
| `npm run og` | Regenerate the share images and raster icons (needs Chrome; set `CHROME_PATH` if it is elsewhere) |

## How it is built

### Routing

Every page lives under `/en/` or `/pt/` (no language detection). `/` is a 301 to `/en/` at nginx, with
`src/pages/index.astro` as a meta-refresh fallback.

### Adding or editing a page

- A page is `src/content/pages/<slug>/` with `pt.mdx`, `en.mdx` and `diagram.ts`.
- Run `npm run og` after adding a page or changing a title or summary, and commit the PNGs in `public/og/`.
  The build fails when a page has no image, but a stale one passes silently.
- The image URL carries a hash of the file (`?v=…`), so social previews refresh when the image changes.

### Icons

`public/favicon.svg` is the source. `npm run og` also writes `favicon.ico` (32 × 32) and
`apple-touch-icon.png` (180 × 180) from it.

### Content Security Policy

Astro emits the CSP as a meta tag (directives in `astro.config.mjs`). Astro does not hash `is:inline`
blocks, so each one must register its own hash:

```astro
---
import { cspHash } from '../lib/csp.ts';
const body = '...';
Astro.csp?.insertScriptHash(cspHash(body)); // insertStyleHash for <style is:inline>
---
<script is:inline set:html={body} />
```

`scripts/check-csp.ts` runs at the end of `npm run build` and fails if any inline script or style on any
page is not allowed by a hash.

### Conventions

- Relative TS imports use explicit `.ts` extensions (tests run on Node's native type stripping).
- No TS enums, namespaces or parameter properties.

### Deploy

Every push to `main` deploys the site; the one-time setup steps, in order, are in [deploy/README.md](deploy/README.md).

## What broke and what I learned

| Problem | Cause | Fix | Lesson |
| --- | --- | --- | --- |
| If the player's script failed to load, the page showed a dead stage | An inline script laid the stage out before the player module ran, and nothing undid it when the module never came | The page drops that layout at load and shows both chapters with their full step lists | A page that hides content for a script needs a way back when the script fails |
| The layout jumped right after the page loaded | The stage layout waited for a class that the player's script set | A script in the head marks the page before the first paint, and the layout keys on that mark | What the first paint needs has to be decided before the first paint |
| A code snippet could come out empty and the build still passed | A pinned range with only blank lines counted as a valid snippet | An empty slice now fails the build and names the repository, commit and path | Fail the build on content a reader would see as broken |

## Tests

```bash
npm test
```

Unit tests run on Node's own test runner (`node --test`) and cover the translations, the code snippets and the content of each page. `npm run build` runs them again, then the type-check and the CSP check, so a failing test stops a deploy.

---
[João Abreu](https://joaoabreu.dev) · Back-end · Java · Spring Boot
