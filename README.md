# patterns

Bilingual (EN/PT) static site that explains design patterns with step-by-step animated diagrams.
Built with Astro; live at https://patterns.joaoabreu.dev.

## Commands

| Command | Action |
| --- | --- |
| `npm ci` | Install dependencies (Node 24) |
| `npm run dev` | Dev server at `localhost:4321` |
| `npm test` | Unit tests (`node --test`) |
| `npm run check` | Type-check Astro and TS files |
| `npm run build` | Static build into `dist/` |

## Routing

Every page lives under `/en/` or `/pt/` (no language detection). `/` is a 301 to `/en/` at nginx, with
`src/pages/index.astro` as a meta-refresh fallback.

## Conventions

- Relative TS imports use explicit `.ts` extensions (tests run on Node's native type stripping).
- No TS enums, namespaces or parameter properties.

## Deploy

Every push to `main` deploys the site; the one-time setup steps, in order, are in [deploy/README.md](deploy/README.md).
