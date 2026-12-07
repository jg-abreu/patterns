# patterns.joaoabreu.dev — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir e publicar o site estático bilíngue `patterns.joaoabreu.dev`, com 10 páginas de design patterns e system design em diagramas animados passo a passo ligados a código real do GitHub.

**Architecture:** Astro estático, no mesmo estilo do portfólio. Cada página é uma pasta de conteúdo (`pt.mdx`, `en.mdx`, `diagram.ts`). Um validador e um buscador de snippets (TypeScript puro, testado com `node --test`) rodam no build e o fazem falhar se algo estiver inconsistente. Um componente Astro desenha o SVG e a lista de passos sem JS; um script de cliente pequeno aplica o estado de cada passo trocando classes.

**Tech Stack:** Astro 7, TypeScript 6, Shiki (já embutido no Astro), `@astrojs/sitemap`, `node --test` (Node 24), GitHub Actions + rsync, nginx.

**Spec:** `docs/superpowers/specs/2026-12-07-patterns-site-design.md`

**Fora deste plano:** a linha "Padrões usados aqui" nas páginas de projeto do portfólio (spec 7.5, segundo item). É outro repositório (`jg-abreu/portfolio`) e vira um plano próprio depois do deploy deste site. Este plano só produz o `index.json` que ela vai consumir.

## Global Constraints

- Repositório novo: `jg-abreu/patterns`. Node 24, `npm ci`, testes com `node --test` (igual a `portfolio/package.json`: `"test": "node --test scripts/*.test.ts"`, aqui `node --test "src/**/*.test.ts" "scripts/*.test.ts"`).
- i18n idêntico ao portfólio (`portfolio/astro.config.mjs`): `defaultLocale: 'en'`, `locales: ['en','pt']`, `prefixDefaultLocale: true`, **sem detecção de idioma**. `/` → 301 para `/en/` (nginx) e uma página `src/pages/index.astro` com meta refresh para `/en/` como reserva.
- Rotas: `/<locale>/` (índice) e `/<locale>/<slug>/`. Slug em inglês, igual nos dois idiomas.
- Saída 100% estática (`output: 'static'`), `site: 'https://patterns.joaoabreu.dev'`.
- Snippets "No meu projeto": sempre `commit` SHA de 40 hex, nunca branch. URL raw: `https://raw.githubusercontent.com/jg-abreu/<repo>/<commit>/<path>`. Link: `https://github.com/jg-abreu/<repo>/blob/<commit>/<path>#L<start>-L<end>`. Falha de fetch ou recorte vazio = **build falha**. Cache em `.cache/snippets/` (no `.gitignore`).
- Commits fixados (main em 2026-12-07): `portfolio` = `98e2ddbb47a6c31080db78c0a47aa60650588421`; `tutoring-management-system` = `3741dafc97d4d08a3414ac9a6a94ebd6c26bf95d`. Nunca apontar para `portfolio-api` nem `tutoring-management` (arquivados).
- Código da aba Teoria: Java.
- Sem biblioteca de animação: transições CSS e `stroke-dashoffset`.
- `prefers-reduced-motion: reduce` desliga a animação das setas (`flow`), mas os estados continuam mudando.
- Teclado: ← e → trocam de passo quando o foco está dentro do player.
- Sem JS, cada página mostra o SVG no estado do passo 1 e a lista ordenada completa dos passos (título e texto).
- Visual: mesmos tokens de cor e fonte do portfólio (`portfolio/src/layouts/Base.astro`), com tema claro e escuro do mesmo jeito que ele faz.
- Toda página tem um seletor PT/EN que leva ao mesmo slug no outro idioma.

## Review Focus

1. **Tradução fora de sincronia:** um `diagram.ts` com texto de passo só em `pt`, ou `pt.mdx` sem `en.mdx`. Deve quebrar o build com a mensagem dizendo qual slug e qual passo (testes nas Tasks 2 e 5).
2. **Linhas destacadas fora do trecho:** `code.mine` com `lines: [130, 154]` e um passo destacando a linha 30 do recorte (o recorte tem 25). Deve quebrar o build (Task 2).
3. **Arquivo no GitHub mudou de tamanho:** o recorte pedido passa do fim do arquivo naquele commit. Deve falhar com uma mensagem que cita repo, path e commit, e nunca publicar um recorte truncado (Task 3).
4. **Build sem rede:** com o cache preenchido, `npm run build` passa offline. Sem cache e sem rede, falha com mensagem clara, sem travar (Task 3).
5. **Clique rápido e limites:** "Anterior" no passo 1 e "Próximo" no último ficam desabilitados, e trocar de aba no meio da animação mantém o passo atual (Task 4).

---

## File Structure

```
astro.config.mjs                 i18n, sitemap, site
src/lib/diagram/types.ts         tipos do diagrama (Diagram, Step, CodeRef...)
src/lib/diagram/validate.ts      validateDiagram() — erros legíveis
src/lib/diagram/step-state.ts    computeStepState() — estado puro de um passo
src/lib/snippets.ts              fetchSnippet(), githubBlobUrl()
src/lib/i18n.ts                  strings da interface PT/EN, helpers de rota
src/components/StepPlayer.astro  SVG + narração + abas + código + controles
src/components/step-player.ts    script de cliente (usa computeStepState)
src/components/CodePane.astro    Shiki linha a linha, com data-line
src/content.config.ts            coleção "pages" (frontmatter)
src/content/pages/<slug>/{pt.mdx,en.mdx,diagram.ts}
src/pages/index.astro            reserva: meta refresh para /en/
src/pages/[locale]/index.astro   índice agrupado
src/pages/[locale]/[slug].astro  página de padrão
src/pages/index.json.ts          slug → projetos (para o portfólio)
src/layouts/Base.astro           tokens visuais, seletor de idioma, tema
scripts/content.test.ts          valida todo o conteúdo real
deploy/nginx/patterns.conf
.github/workflows/deploy.yml
```

---

### Task 1: Esqueleto do site (Astro, i18n, layout, testes)

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `.gitignore`, `src/layouts/Base.astro`, `src/lib/i18n.ts`, `src/pages/index.astro`, `src/pages/[locale]/index.astro` (temporário: só título), `README.md`
- Test: `src/lib/i18n.test.ts`
- Dependências: `astro@^7`, `@astrojs/mdx`, `@astrojs/sitemap`; dev: `@astrojs/check`, `typescript@^6`, `@types/node@^22`. Script: `"test": "node --test \"src/**/*.test.ts\" \"scripts/*.test.ts\""`.
- O filtro por projeto no índice (spec 7.4, "opcional na v1") fica fora deste plano.

**Interfaces:**
- Produces:
  - `type Locale = 'en' | 'pt'`; `const locales: Locale[] = ['en','pt']`
  - `t(locale: Locale, key: UiKey): string`. Chaves mínimas: `prev`, `next`, `stepOf` (`"passo {n} de {total}"` / `"step {n} of {total}"`), `tabTheory` (`Teoria`/`Theory`), `tabMine` (`No meu projeto`/`In my project`), `viewOnGitHub`, `whereItAppears` (`Onde aparece`/`Where it appears`), `designPatterns`, `systemDesign`
  - `localePath(locale: Locale, slug?: string): string` → `/en/`, `/pt/observer/`
  - `Base.astro` props: `{ locale: Locale; title: string; description: string; slug?: string }`; ele desenha o seletor de idioma usando `localePath(outro, slug)`

- [ ] **Step 1: Escrever os testes que falham** em `src/lib/i18n.test.ts`: `localePath('pt','observer') === '/pt/observer/'`; `localePath('en') === '/en/'`; `t('pt','stepOf')` contém `{n}` e `{total}`; todas as chaves existem nos dois idiomas (iterar `Object.keys` do dicionário EN e checar PT).
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `src/lib/i18n.ts`, `astro.config.mjs` (constraints globais), `Base.astro` (copiar tokens, fontes e o mecanismo de tema de `portfolio/src/layouts/Base.astro`; cabeçalho próprio "patterns" com link para `joaoabreu.dev`) e `src/pages/index.astro` (meta refresh + link para `/en/`).
- [ ] **Step 4: Rodar** `npm test && npm run build`. Esperado: PASS, com `dist/en/index.html` e `dist/pt/index.html` existindo.
- [ ] **Step 5: Commit** `feat: scaffold Astro site with en/pt routing`

---

### Task 2: Modelo e validador do diagrama

**Files:**
- Create: `src/lib/diagram/types.ts`, `src/lib/diagram/validate.ts`
- Test: `src/lib/diagram/validate.test.ts`

**Interfaces:**
- Produces (`types.ts`), exatamente o modelo da spec 7.2:
  ```ts
  type L10n = { pt: string; en: string };
  type NodeKind = 'class'|'object'|'service'|'db'|'queue'|'client';
  interface DiagramNode { id: string; label: L10n; sublabel?: L10n; x: number; y: number; w: number; h: number; kind?: NodeKind }
  interface DiagramEdge { id: string; from: string; to: string; label?: L10n; curve?: number }
  type NodeState = 'active'|'done'|'dim'; type EdgeState = 'idle'|'static'|'flow';
  interface Step { title: L10n; text: L10n; nodes?: Record<string, NodeState>; edges?: Record<string, EdgeState>; labels?: Record<string, L10n>; code: { theory?: number[]; mine?: number[] } }
  interface MineRef { repo: string; path: string; commit: string; lines: [number, number]; lang: string }
  interface Diagram { viewBox: [number, number]; nodes: DiagramNode[]; edges: DiagramEdge[]; steps: Step[]; code: { theory: { lang: string; source: string }; mine?: MineRef } }
  ```
- Produces (`validate.ts`): `validateDiagram(d: Diagram, slug: string): string[]`, que devolve a lista de erros (vazia = válido). Cada mensagem começa com `"<slug>: "`. Linhas de código são **1-based, relativas ao trecho**.

- [ ] **Step 1: Escrever os testes que falham.** Partir de uma fixture válida mínima (2 nós, 1 aresta, 2 passos, teoria com 5 linhas, `mine` com `lines: [10, 14]`) e checar:
  - fixture válida → `[]`
  - aresta com `from: 'x'` inexistente → erro contendo `edge "e1"` e `"x"`
  - passo 2 com `nodes: { ghost: 'active' }` → erro contendo `step 2` e `ghost`
  - passo com `title: { pt: 'A', en: '' }` → erro contendo `step 1` e `en`
  - `code.theory: [6]` com teoria de 5 linhas → erro contendo `theory line 6`
  - `code.mine: [6]` com `lines: [10, 14]` (5 linhas) → erro contendo `mine line 6`
  - `code.mine` usado num passo sem `code.mine` no diagrama → erro
  - `steps: []` → erro; ids de nó duplicados → erro
  - `commit: 'main'` → erro contendo `40-hex`
  - `lines: [20, 10]` → erro
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `validateDiagram`, acumulando todos os erros (não parar no primeiro).
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: diagram model and validator`

---

### Task 3: Buscador de snippets do GitHub

**Files:**
- Create: `src/lib/snippets.ts`
- Test: `src/lib/snippets.test.ts`

**Interfaces:**
- Consumes: `MineRef` (Task 2)
- Produces:
  - `githubBlobUrl(ref: MineRef): string`
  - `fetchSnippet(ref: MineRef, opts?: { fetch?: typeof fetch; cacheDir?: string }): Promise<{ code: string; url: string }>`. O padrão de `cacheDir` é `.cache/snippets`, e a chave do cache é `<repo>/<commit>/<path>` (o arquivo inteiro; o recorte é feito depois).

- [ ] **Step 1: Escrever os testes que falham** (com `fetch` falso e `cacheDir` temporário via `fs.mkdtemp`):
  - `githubBlobUrl({repo:'portfolio', path:'api/X.java', commit:'98e2…421', lines:[11,64]})` === `https://github.com/jg-abreu/portfolio/blob/98e2ddbb47a6c31080db78c0a47aa60650588421/api/X.java#L11-L64`
  - arquivo falso com 20 linhas e `lines:[3,5]` → `code` com exatamente as linhas 3 a 5, unidas por `\n`, sem `\n` no fim
  - o `fetch` falso foi chamado com `https://raw.githubusercontent.com/jg-abreu/portfolio/<commit>/api/X.java`
  - segunda chamada igual → `fetch` não é chamado de novo (veio do cache)
  - resposta 404 → rejeita com mensagem contendo repo, path e commit
  - `lines:[18,25]` num arquivo de 20 linhas → rejeita (`beyond end of file`), sem recorte parcial
  - `fetch` que lança erro (sem rede) e cache vazio → rejeita com mensagem contendo `network`
  - CRLF no arquivo → recorte sem `\r`
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Timeout de 15 s com `AbortSignal.timeout(15000)`. Se a variável `GITHUB_TOKEN` existir, enviar `Authorization: Bearer`.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: pinned GitHub snippet fetcher with cache`

---

### Task 4: Player passo a passo (estado, componente, cliente)

**Files:**
- Create: `src/lib/diagram/step-state.ts`, `src/components/StepPlayer.astro`, `src/components/CodePane.astro`, `src/components/step-player.ts`
- Test: `src/lib/diagram/step-state.test.ts`

**Interfaces:**
- Consumes: `Diagram`, `Locale` (Tasks 1–2), `fetchSnippet` (Task 3)
- Produces:
  - `computeStepState(d: Diagram, index: number, locale: Locale, tab: 'theory'|'mine'): { nodes: Record<string, NodeState|'idle'>; edges: Record<string, EdgeState>; labels: Record<string, string>; lines: number[]; title: string; text: string; canPrev: boolean; canNext: boolean }`
    - Nó ou aresta ausente do passo → `'idle'`. `labels` **acumulam** dos passos 0..index (o status mudado no passo 2 continua no passo 4) e caem no `sublabel` original quando nunca mudaram.
    - `index` fora do intervalo é limitado com clamp a `[0, steps.length-1]`.
  - `<StepPlayer diagram={Diagram} locale={Locale} />`: no build, busca o snippet (`fetchSnippet`) se houver `code.mine`, e serializa o diagrama em `<script type="application/json">` para o cliente.
  - `<CodePane code lang id />`: renderiza com `codeToTokens` do Shiki, um `<div data-line="n">` por linha (1-based).
  - Classes CSS aplicadas pelo cliente: nó `.is-active` `.is-done` `.is-dim`; aresta `.is-static` `.is-flow`; linha `.hl`.
  - Layout do modelo C (spec seção 4). Abaixo de 760px empilha. A aba "No meu projeto" só existe se houver `code.mine`, e mostra o link `githubBlobUrl` abaixo do código.

- [ ] **Step 1: Escrever os testes que falham** de `computeStepState` com uma fixture de 3 passos:
  - passo 0: `canPrev === false`; último passo: `canNext === false`
  - nó não citado no passo → `'idle'`
  - label trocado no passo 1 continua no passo 2; no passo 0 vale o `sublabel`
  - `tab:'mine'` devolve `step.code.mine`; `tab:'theory'` devolve `step.code.theory`; ausente → `[]`
  - `index: 99` → estado do último passo
  - `locale:'en'` devolve `title.en`
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `computeStepState`, os dois componentes e `step-player.ts`. O cliente guarda `{index, tab}`, chama `computeStepState` a cada clique, tecla ou troca de aba e aplica as classes. Trocar de aba não muda `index`. Desabilitar os botões com `canPrev` e `canNext`. Usar `@media (prefers-reduced-motion: reduce)` para remover a animação de `.is-flow`. Fora do JS: renderizar o estado do passo 0 no HTML e uma `<ol>` com todos os passos, que o script esconde (`hidden`) ao iniciar.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS. Depois criar uma página temporária `src/pages/[locale]/_demo.astro` com a fixture, rodar `npm run dev`, clicar até o fim, trocar de aba no passo 3 e conferir que o passo se mantém. Testar ← →, e com JS desligado ver a lista. Apagar `_demo.astro`.
- [ ] **Step 5: Commit** `feat: step-by-step diagram player`

---

### Task 5: Coleção de conteúdo, rotas e índice

**Files:**
- Create: `src/content.config.ts`, `src/lib/content.ts`, `src/pages/[locale]/[slug].astro`, `src/pages/index.json.ts`, `scripts/content.test.ts`
- Modify: `src/pages/[locale]/index.astro` (índice real)

**Interfaces:**
- Consumes: Tasks 1–4
- Produces:
  - Frontmatter (zod em `content.config.ts`): `{ title: string; summary: string; kind: 'pattern'|'system-design'; tags: string[]; order: number; projects: { repo: string; portfolioId?: string }[] }`
  - `loadAllPages(): Promise<{ slug: string; pt: Entry; en: Entry; diagram: Diagram }[]>` em `src/lib/content.ts`, que **lança erro** se uma pasta não tiver `pt.mdx`, `en.mdx` e `diagram.ts`, ou se `validateDiagram` devolver erros (junta todas as mensagens).
  - `/index.json`: `[{ slug, kind, title: {pt,en}, projects: [{repo, portfolioId?}] }]`, ordenado por `order`.
  - Página: `Base` + título + resumo + `StepPlayer` + corpo MDX + seção "Onde aparece" (link para o repo; e para `https://joaoabreu.dev/<locale>/projects/<portfolioId>/` só se `portfolioId` existir).
  - Índice: dois grupos (`designPatterns`, `systemDesign`), cada item com título, resumo e etiquetas de repositório.

- [ ] **Step 1: Escrever o teste que falha** `scripts/content.test.ts`: para toda pasta em `src/content/pages/`, existe `pt.mdx`, `en.mdx` e `diagram.ts`; o `default export` de `diagram.ts` passa em `validateDiagram` sem erros; o frontmatter `kind` é igual nos dois idiomas; `projects` é igual nos dois idiomas. Criar uma pasta-fixture `src/content/pages/_fixture/` só com `pt.mdx` e conferir que o teste falha.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL em `_fixture` (falta `en.mdx`).
- [ ] **Step 3: Implementar** a coleção, `loadAllPages` e as rotas (`getStaticPaths` = locales × slugs; pastas com prefixo `_` são ignoradas pela coleção e pelo teste). Apagar `_fixture`. Encadear no `build`: `"build": "npm test && astro check && astro build"`.
- [ ] **Step 4: Rodar** `npm run build`. Esperado: PASS, sem páginas de conteúdo ainda e com `dist/index.json` = `[]`.
- [ ] **Step 5: Commit** `feat: content collection, pattern routes and index`

**Checkpoint de deploy:** depois da Task 6, o site já vale publicar. A Task 12 pode ser feita logo após a Task 6, se o João quiser ver no ar cedo.

---

### Task 6: Página Observer (valida o vocabulário inteiro)

**Files:** `src/content/pages/observer/{pt.mdx,en.mdx,diagram.ts}`

- Frontmatter: `kind: pattern`, `order: 10`, `projects: [{ repo: 'portfolio', portfolioId: <confirmar em https://joaoabreu.dev/api/projects; se não houver, omitir> }]`
- `code.mine`: `{ repo: 'portfolio', commit: '98e2ddbb47a6c31080db78c0a47aa60650588421', path: 'api/src/main/java/dev/joaoabreu/portfolioapi/profile/ProfileCardCache.java', lines: [32, 50], lang: 'java' }`. Confira o intervalo abrindo o arquivo nesse commit: ele deve cobrir `refresh()` (`@Scheduled`), `onPublished` (linha 43) e `rerender()`.
- Nós: `ProfileCardSettingsService` (sujeito; sublabel `rascunho`/`draft`), `Spring events` (canal), `ProfileCardCache` (observador; sublabel `card v1`), `Visitante` (client).
- Passos (5): (1) o cache existe e serve o card v1; (2) o admin publica as configurações, e o sublabel do service muda para `publicado`/`published`; (3) depois do commit da transação, `publishEvent(new Published())` faz a aresta service→events ficar `flow`; (4) o Spring entrega o evento a `onPublished`, com events→cache `flow`, cache `active` e o destaque de `mine` na linha relativa de `onPublished`; (5) `rerender()` gera o card v2, o cache fica `done` com sublabel `card v2`, e o visitante recebe o novo card. O texto explica que o service não conhece o cache.
- Teoria: o exemplo `Pedido` / `Email` / `Estoque` / `NotaFiscal` do mockup, em Java.
- Corpo MDX: quando usar, prós e contras, e por que `@TransactionalEventListener` (só avisa depois do commit).

- [ ] **Step 1:** Criar só o `diagram.ts` e rodar `npm test`. Esperado: o `content.test.ts` falha porque faltam os `.mdx`.
- [ ] **Step 2:** Escrever `pt.mdx` e `en.mdx`. O inglês tem que ser natural, não tradução literal.
- [ ] **Step 3:** Rodar `npm run build`. Esperado: PASS. Abrir `/pt/observer/` e `/en/observer/` no `npm run preview`, percorrer os 5 passos nas duas abas e conferir que as linhas acesas na aba "No meu projeto" são as de `onPublished` e `rerender`.
- [ ] **Step 4:** Commit `content: observer page`.
- [ ] **Step 5:** **Revisão do João**: ele lê a página nos dois idiomas antes da próxima task. Essa página define o tom das outras.

---

### Task 7: Página Rate limiter (system design com estado numérico)

**Files:** `src/content/pages/rate-limiter/{pt.mdx,en.mdx,diagram.ts}`

- `kind: system-design`, `order: 110`
- `code.mine`: `portfolio` @ `98e2ddbb…421`, `api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantRateLimiter.java`, `lines: [28, 44]` (`acquire`)
- Nós: `Cliente A`, `Cliente B`, `AssistantRequestFilter`, `AssistantRateLimiter` (sublabel muda: `janela 1 · total 0`), `AssistantService`.
- Passos (6): pedido de A aceito (contadores sobem); A chega ao limite por cliente → `429` com `Retry-After`; B ainda passa; o limite global é atingido e B também recebe 429; a janela vira e os contadores zeram (`window != currentWindow`); teto de `maxClients` (um cliente novo é recusado mesmo com saldo). Os rótulos mostram os contadores mudando via `labels`.
- Teoria: rate limiter de janela fixa genérico. O corpo compara com janela deslizante e token bucket, só em texto.

- [ ] **Step 1–4:** mesmo ciclo da Task 6 (diagram → teste falha → mdx → build e conferência no preview → commit `content: rate limiter page`).

---

### Tasks 8–11: Páginas restantes (mesmo ciclo da Task 6, um commit por página)

Todos os `commit` são os SHAs das Global Constraints. Antes de fixar `lines`, confira cada intervalo no arquivo naquele commit e aperte-o ao trecho mínimo que mostra o passo.

| Task | slug · kind · order | `code.mine` (repo · path · lines) | Passos (essência) |
|---|---|---|---|
| 8a | `strategy` · pattern · 20 | portfolio · `api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantService.java` · `[18, 40]`; o corpo cita `AssistantModel.java` (interface, 6 linhas) e `GeminiAssistantModel.java:21` | Service recebe `AssistantModel` no construtor → chama `generate` → a implementação Gemini responde → trocar por outra implementação sem mudar o service (nó alternativo `OutroModelo` acende) |
| 8b | `chain-of-responsibility` · pattern · 30 | tutoring-management-system · `src/main/java/com/joaoguilherme/tutoringmanagementsystem/config/JwtAuthenticationFilter.java` · `[30, 39]`; o corpo cita `SecurityConfig.java:38` (`addFilterBefore`) e `AssistantRequestFilter` | Requisição entra → filtro JWT lê o token e autentica → `filterChain.doFilter` passa adiante → próximo filtro → controller; variante: um filtro corta a corrente (401/413) |
| 9a | `state` · pattern · 40 | tutoring-management-system · `…/service/SessionService.java` · `[130, 154]` | "Como eu fiz": transições de `EnrollmentStatus` com `if`. A aba Teoria mostra a versão refatorada com classes `Confirmed`/`Waitlisted`/`Cancelled`. Passos: matrícula confirmada → cancelar → status muda → regra de transição inválida (`InvalidEnrollmentStatusException`) |
| 9b | `repository` · pattern · 50 | tutoring-management-system · `…/repository/EnrollmentRepository.java` · `[12, 25]` | Service pede dados por um método com nome de negócio → Spring Data gera a consulta → banco → entidade volta; o DTO (`dto/EnrollmentResponse.java`) sai para o controller |
| 10a | `db-queue-retry` · system-design · 120 | portfolio · `api/src/main/java/dev/joaoabreu/portfolioapi/contact/ContactDeliveryWorker.java` · `[22, 61]` | Mensagem gravada `pending` → worker reivindica com `FOR UPDATE SKIP LOCKED` (lease de 5 min, um segundo worker pula a linha travada) → SMTP ok → `sent`; caminho de falha: backoff `60s << (attempts-1)` → após 5 tentativas `failed` |
| 10b | `scheduled-cache` · system-design · 130 | portfolio · `…/profile/ProfileCardCache.java` · `[32, 50]` | `@Scheduled` a cada 15 min busca no GitHub → snapshot → render com ETag → visitante recebe do cache → `If-None-Match` → 304; o GitHub fora do ar mantém o último snapshot. Link para a página `observer`, porque é o mesmo arquivo |
| 11a | `waitlist-promotion` · system-design · 140 | tutoring-management-system · `…/service/SessionService.java` · `[146, 165]` | Sessão cheia → aluno entra na fila (posição) → um confirmado cancela → o primeiro da fila é promovido e notificado (`SPOT_PROMOTED`) → posições renumeradas |
| 11b | `deploy` · system-design · 150 | portfolio · `.github/workflows/deploy.yml` · (o bloco `rsync`; confira as linhas) · lang `yaml` | push na main → Actions faz o build → rsync para `/var/www/portfolio` → nginx serve o estático e faz proxy de `/api` para o Spring no Compose → Cloudflare na frente |

Para cada linha: Step 1 diagram → Step 2 `npm test` falha → Step 3 mdx PT e EN → Step 4 `npm run build` e conferência no preview → Step 5 commit `content: <slug> page`.

---

### Task 12: Deploy em patterns.joaoabreu.dev

**Files:**
- Create: `deploy/nginx/patterns.conf`, `.github/workflows/deploy.yml`, uma seção "Deploy" no `README.md`

**Interfaces:**
- Consumes: os segredos `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`, `DEPLOY_HOST` (os mesmos nomes do portfólio, cadastrados no repo `patterns` pelo João)

- [ ] **Step 1:** `deploy.yml` copiando a estrutura de `portfolio/.github/workflows/deploy.yml`: `on: push main` + `workflow_dispatch`, Node 24, `npm ci`, `npm run build` com `GITHUB_TOKEN`, setup de SSH e `rsync -az --delete-delay --delay-updates dist/ deploy@$DEPLOY_HOST:/var/www/patterns/`. Sem `schedule`, porque os snippets são fixados.
- [ ] **Step 2:** `patterns.conf` seguindo `portfolio/deploy/nginx/portfolio.conf`: `server_name patterns.joaoabreu.dev`, 80→443, certificado `/etc/ssl/cloudflare/joaoabreu.dev.pem` (**conferir se o certificado de origem cobre `*.joaoabreu.dev`**; `tutoring.joaoabreu.dev` sugere que sim), `root /var/www/patterns`, `location = / { return 301 /en/; }`, `try_files $uri $uri/ =404`, cache longo para `/_astro/`.
- [ ] **Step 3:** **Passos do João**, documentados no README: criar o registro DNS `patterns` no Cloudflare; criar `/var/www/patterns` com dono `deploy`; instalar o `patterns.conf` e rodar `nginx -t && systemctl reload nginx`; cadastrar os 3 segredos.
- [ ] **Step 4:** Rodar o workflow (`workflow_dispatch`). Verificar com `curl -sI https://patterns.joaoabreu.dev/` → `301` com `location: /en/`; `curl -s https://patterns.joaoabreu.dev/en/observer/ | grep -c 'data-line'` → maior que 0; `curl -s https://patterns.joaoabreu.dev/index.json` → lista com os slugs.
- [ ] **Step 5:** Commit `chore: deploy to patterns.joaoabreu.dev`
