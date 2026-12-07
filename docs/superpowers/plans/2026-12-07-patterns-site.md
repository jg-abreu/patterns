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
- Código da aba Teoria: Java. (Desde a Task 6e: o código do capítulo "A história".)
- Toda página tem dois capítulos animados, `story` e `project` (spec seção 4). Histórias e analogias são originais.
- Sem biblioteca de animação: transições CSS, `stroke-dashoffset` e `requestAnimationFrame`.
- Movimento (spec 7.8): mensagens viajam pelas setas só ao avançar um passo; contadores contam; fichas deslizam entre caixas; ▶ Reproduzir avança sozinho e qualquer interação pausa; `prefers-reduced-motion` mostra tudo no estado final sem movimento.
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

### Task 6a: Movimento — modelo, validador e estado puro

Spec: seção 7.8. Esta tarefa e as Tasks 6b e 6c foram acrescentadas em 2026-12-07, depois da Task 6, a pedido do João (os três níveis de movimento). Elas rodam **antes da Task 7**.

**Files:**
- Modify: `src/lib/diagram/types.ts`, `src/lib/diagram/validate.ts`, `src/lib/diagram/step-state.ts`
- Create: `src/lib/diagram/motion.ts`
- Test: `src/lib/diagram/validate.test.ts`, `src/lib/diagram/step-state.test.ts`, `src/lib/diagram/motion.test.ts`

**Interfaces:**
- Consumes: os tipos atuais e `computeStepState` (Tasks 2 e 4).
- Produces (`types.ts`, aditivo, sem quebrar o conteúdo existente):
  ```ts
  interface StepMessage { edge: string; label?: L10n; reverse?: boolean; wave?: number }
  interface DiagramToken { id: string; label: L10n; kind?: NodeKind }
  type TokenPlacement = { at: string; slot?: number } | null;
  // Step ganha: messages?: StepMessage[]; tokens?: Record<string, TokenPlacement>
  // Diagram ganha: tokens?: DiagramToken[]
  ```
- `StepState` ganha:
  - `nodeLabels: Record<string,string>` e `edgeLabels: Record<string,string>`, no lugar de `labels`. Os `labels` dos passos só valem para nós (R5). Isso corrige a colisão P4-3.
  - `tokens: Record<string, { at: string; slot: number } | null>`. As posições acumulam dos passos 0..i, e um token nunca posicionado vale `null`.
  - `messages: { edge: string; label: string; reverse: boolean; wave: number }[]`, com as mensagens **do próprio passo i**, já ordenadas por `wave`.
- `motion.ts` (puro, usado pelo cliente):
  - `numericTween(from: string, to: string, t: number): string | null`. Devolve `null` quando os textos não diferem só em números. Com `t` em [0,1], interpola cada número e arredonda para inteiro se os dois extremos forem inteiros. `numericTween('total 3','total 7',0.5) === 'total 5'`; `numericTween('aberto','pago',0.5) === null`.
  - `tokenRect(node: DiagramNode, slot: number, count: number): { x: number; y: number; w: number; h: number }`. Fichas em fila dentro da caixa, abaixo do rótulo, com altura de 20, espaço de 6 e largura igual a `min(96, (node.w - 16 - 6*(count-1)) / count)`. A posição é determinística e não sai da caixa.
  - `waves(messages): number[][]`, que agrupa os índices das mensagens por `wave` em ordem crescente.

- [ ] **Step 1: Escrever os testes que falham.**
  - Validador:
    - `messages[].edge` desconhecido gera erro com `step N` e o id.
    - `wave` negativo ou não inteiro gera erro.
    - Token com id duplicado gera erro, e token com `label` sem `en` também.
    - `tokens` de um passo citando um token não declarado gera erro.
    - `at` que não é id de nó gera erro.
    - `slot` negativo ou não inteiro gera erro.
    - Um diagrama sem `messages` e sem `tokens` continua válido, e o Observer atual passa.
  - `computeStepState`:
    - O token posicionado no passo 1 continua no passo 3 se não for citado.
    - `null` esconde o token.
    - Um token nunca citado vale `null`.
    - `messages` traz só as do passo atual, ordenadas por `wave`.
    - Um nó e uma aresta com o mesmo id não colidem (`nodeLabels` e `edgeLabels` são separados).
  - `motion.ts`:
    - Os exemplos acima.
    - `t=0` devolve `from` e `t=1` devolve `to`.
    - Número decimal (`1.5 s` → `3.5 s`).
    - Quantidade de números diferente entre os textos devolve `null`.
    - `tokenRect` com `count` 1 e 3 fica dentro da caixa.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Atualizar os pontos que usam `state.labels` em `StepPlayer.astro` e `step-player.ts` para `nodeLabels`/`edgeLabels`, sem outra mudança visual.
- [ ] **Step 4: Rodar** `npm test && npm run build`. Esperado: PASS, com a página do Observer idêntica.
- [ ] **Step 5: Commit** `feat: motion model (messages, tokens) and pure helpers`

---

### Task 6b: Movimento — player animado e ▶ Reproduzir

**Files:**
- Modify: `src/components/StepPlayer.astro`, `src/components/step-player.ts`, `src/lib/i18n.ts` (+ teste de chaves)
- Create: `src/components/motion-player.ts` (animações no DOM; o `step-player.ts` continua cuidando de estado e eventos)

**Interfaces:**
- Consumes: Task 6a (`computeStepState`, `numericTween`, `tokenRect`, `waves`).
- Produces: novas chaves i18n `play` (`Reproduzir`/`Play`) e `pause` (`Pausar`/`Pause`).
  - Markup: um `<g data-tokens>` com um `<g data-token="id">` por token (retângulo + texto) e um `<g data-messages>` vazio, onde o cliente cria as pílulas. O botão `[data-play]` fica ao lado de Anterior/Próximo.
  - `motion-player.ts` exporta:
    - `playMessages(root: Element, svg: SVGSVGElement, messages, opts: { reduced: boolean }): Promise<void>`. A pílula segue o `<path>` da aresta com `getTotalLength`/`getPointAtLength` em `requestAnimationFrame`, durante 800 ms por onda. Ao chegar, ela some com um fade. Com `reduced`, resolve na hora.
    - `moveTokens(...)` usa transição CSS de `transform`.
    - `tweenLabel(el, from, to, reduced)` usa `numericTween` durante 600 ms e cai num fade quando o resultado é `null`.
    - `pulse(el)` adiciona e depois remove a classe `.is-pulse`.

- [ ] **Step 1:** Adicionar as chaves `play`/`pause` com o teste de i18n. Rodar `npm test` e ver FAIL, depois implementar e ver PASS.
- [ ] **Step 2:** Implementar a navegação:
  - Viagens e animações só acontecem ao avançar exatamente um passo (Próximo, → ou ▶). Voltar ou pular aplica o estado final direto.
  - Um clique durante uma animação cancela as animações em curso e aplica o estado final, sem deixar pílulas penduradas.
  - Durante a reprodução, o player espera as ondas terminarem, depois mais 2500 ms, e avança. Ele para no último passo e o botão volta a mostrar ▶.
  - Qualquer clique, tecla ou troca de aba pausa a reprodução.
  - `prefers-reduced-motion` é lido com `matchMedia` e respeitado em tudo.
- [ ] **Step 3:** Página temporária `src/pages/[locale]/demo.astro`, apagada antes do commit, com uma fixture que tem duas ondas de mensagens, um contador (`total 0` → `total 3`), um rótulo textual e duas fichas que trocam de caixa. Conferir no navegador:
  - As pílulas seguem a curva e as ondas andam em sequência.
  - O contador conta, o fade acontece e a ficha desliza.
  - Clicar Próximo várias vezes rápido não deixa resíduos.
  - Voltar não anima.
  - ▶ vai até o fim e para, e um clique pausa.
  - Com animação reduzida emulada (DevTools ou `matchMedia` falso), nada se move.
  - Sem JS, as fichas aparecem nas posições do passo 1.
- [ ] **Step 3b: Palco em tela cheia** (spec seção 4, adendo). Em `StepPlayer.astro` e `[slug].astro`:
  - Largura total da janela e altura `calc(100dvh - <altura do cabeçalho>)`, com grid em duas colunas (diagrama de cerca de 60%).
  - O SVG preenche a coluna (`width:100%; height:100%`, `preserveAspectRatio="xMidYMid meet"`), com os controles embaixo.
  - Na coluna da direita, a narração fica em `auto` e o código em `1fr` com `overflow:auto`.
  - Título e resumo numa faixa compacta acima do palco, e o MDX depois.
  - Conferir em 1366×768, 1920×1080 e 2560×1440: nenhuma faixa vazia sob o diagrama nem sob o código, e nada cortado.
  - Abaixo de 760px, o palco empilha.
- [ ] **Step 4: Rodar** `npm test && npm run build`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: animated messages, live labels, moving tokens, autoplay and full-screen stage`

---

### Task 6c: Observer com mensagens e proporção do palco

**Files:** `src/content/pages/observer/diagram.ts`, `src/lib/diagram/validate.ts` (+ teste)

**Proporção (ruling R10):** para o palco em tela cheia não sobrar vazio acima e abaixo do diagrama, todo `viewBox` precisa ter proporção `w/h` entre **1,2 e 1,6**. O validador rejeita valores fora dessa faixa com `viewBox aspect <r> outside 1.2–1.6`. Teste: 600×280 (2,14) dá erro, 600×400 (1,5) passa e 600×500 (1,2) passa. Redesenhar o Observer em cerca de 600×400, reposicionando as caixas (pode usar mais altura, como colocar o visitante embaixo) e mantendo as setas legíveis. Conferir em 1366×768, 1920×1080 e 2560×1440: a margem vazia acima e abaixo do SVG deve ficar perto de 0, salvo se o limite de 70% atuar.

Acrescentar `messages`:
- Passo 3: pílula `Published` na aresta service→events.
- Passo 4: `onPublished` na aresta events→cache.
- Passo 5: `card v2` na aresta cache→visitor (onda 0) e, se fizer sentido, `settings.get()` na aresta de leitura cache→service com `reverse` conforme a direção desenhada (onda 0, antes do card, então use ondas 0 e 1).

Não mudar textos nem linhas destacadas, salvo se uma mensagem contradisser a narração.

- [ ] **Step 1:** Editar e rodar `npm test && npm run build`. Esperado: PASS.
- [ ] **Step 2:** Percorrer `/pt/observer/` e `/en/observer/` com Próximo e com ▶, conferindo que cada pacote vai na direção certa.
- [ ] **Step 3:** Commit `content: observer messages and stage aspect`

---

### Task 6d: Revelação progressiva

Spec: 7.8, item 7. Pedido do João depois de ver a 6c. Roda antes da Task 7.

**Files:**
- Modify: `src/lib/diagram/types.ts` (`appearAt?: number` em `DiagramNode` e `DiagramEdge`), `validate.ts` (+ teste), `step-state.ts` (+ teste), `src/components/StepPlayer.astro`, `step-player.ts`, `motion-player.ts`

**Interfaces:**
- `appearSteps(d: Diagram): { nodes: Record<string, number>; edges: Record<string, number> }`, puro, em `step-state.ts`, com índices 0-based. Regras da spec 7.8 item 7. Um elemento nunca citado entra no último passo, e `appearAt` (1-based no conteúdo) tem prioridade.
- `StepState` ganha `visible: { nodes: Record<string, boolean>; edges: Record<string, boolean> }`. No último passo, tudo vale `true`.
- Validador: `appearAt` precisa ser inteiro entre 1 e `steps.length`, senão dá erro com o id. Uma seta com `appearAt` menor que o de uma das suas caixas também dá erro.

- [ ] **Step 1: Testes que falham:**
  - Uma caixa citada só no passo 3 fica invisível nos passos 1 e 2 e visível no 3 e no 4.
  - Uma seta citada no passo 2, com uma caixa que só entra no 3, entra no 3.
  - Uma caixa ligada a uma seta citada no passo 2 entra no 2.
  - Um elemento nunca citado entra no último passo.
  - `appearAt` sobrescreve o cálculo.
  - No último passo, tudo fica visível.
  - Os erros do validador.
- [ ] **Step 2:** Rodar `npm test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar o modelo e o cliente:
  - Classe `.is-hidden` nos elementos ainda não revelados (`opacity: 0`, sem eventos de ponteiro).
  - Ao avançar um passo, os que entram fazem fade com scale de 0.92 para 1 em 350 ms (caixas) e se desenham via `stroke-dasharray/dashoffset` em 500 ms (setas), com o rótulo fazendo fade.
  - As mensagens do passo esperam o desenho das setas terminar.
  - Voltar ou pular esconde ou mostra direto.
  - `prefers-reduced-motion` não anima.
  - Sem JS, tudo fica visível: o build não põe `.is-hidden`, só o script aplica.
  - Cancelar no meio, com clique rápido, deixa o estado final certo.
- [ ] **Step 4:** Conferir no navegador `/pt/observer/` (Próximo, ▶, voltar, clique rápido) e em 1920×1080. Confirmar que nenhuma seta ou caixa aparece antes da hora e que o passo 5 mostra tudo. Rodar `npm test && npm run build`.
- [ ] **Step 5:** Commit `feat: progressive reveal of nodes and edges`

---

### Task 6e: Dois capítulos — a história e o meu projeto

Spec: seção 4 (adendo "Dois capítulos por página") e 7.2. Pedido do João depois de ver a 6d. Roda antes da Task 7.

**Files:**
- Modify: `src/lib/diagram/types.ts`, `validate.ts` (+ teste), `src/lib/i18n.ts`, `src/lib/content.ts`, `src/components/StepPlayer.astro`, `step-player.ts`, `motion-player.ts` (só se o elemento raiz mudar), `CodePane.astro`, `src/pages/[locale]/[slug].astro`, `scripts/content.test.ts`
- Modify: `src/content/pages/observer/{diagram.ts,diagram.test.ts,pt.mdx,en.mdx}`

**Interfaces:**
- `export interface PageDiagrams { story: Diagram; project: Diagram }` em `types.ts`. Todo `diagram.ts` passa a fazer `export default` disso.
- `validatePage(p: PageDiagrams, slug: string): string[]` em `validate.ts`:
  - chama `validateDiagram(p.story, \`${slug}/story\`)` e `validateDiagram(p.project, \`${slug}/project\`)`;
  - erro se a história tiver `code.mine` ou um passo com `code.mine`;
  - erro se o projeto não tiver `code.mine`, ou tiver um passo com `code.theory`.
  - O projeto não exige `code.theory`. Se for preciso, torne `code.theory` opcional no tipo, e a verificação de linhas da teoria só roda quando houver teoria.
- `computeStepState` não muda: recebe um capítulo, e a `tab` vira `'theory'` na história e `'mine'` no projeto.
- i18n: `chapterStory` ("A história" / "The story") e `chapterMine` ("No meu projeto" / "In my project"). Remova `tabTheory` e `tabMine` se ficarem sem uso.

- [ ] **Step 1: Testes que falham:**
  - `validatePage` aceita um par válido.
  - Erra quando a história tem `code.mine`.
  - Erra quando o projeto não tem `code.mine`.
  - Erra quando um passo do projeto tem `code.theory`.
  - Os erros de um capítulo saem com o prefixo `<slug>/story` ou `<slug>/project`.
  - `scripts/content.test.ts` valida as páginas reais com `validatePage`.
  - O teste da tabela de entrada do Observer passa a cobrir os dois capítulos.
- [ ] **Step 2:** Rodar `npm test`. Esperado: FAIL.
- [ ] **Step 3: Player com capítulos** (spec seção 4):
  - Seletor de capítulo no topo do palco, no lugar das abas. Use o padrão ARIA tablist (resolve o P4-2 adiado).
  - Um SVG por capítulo, e só o do capítulo ativo aparece.
  - A contagem é "A história · passo 2 de 5".
  - Próximo e ▶ seguem do último passo da história para o passo 1 do projeto. Anterior faz o caminho inverso. Os limites só desabilitam no passo 1 da história e no último do projeto.
  - Trocar de capítulo pelo seletor vai para o passo 1 daquele capítulo, sem animação.
  - Atravessar de um capítulo para o outro com Próximo ou ▶ entra no passo 1 com a revelação normal.
  - Sem JS, os dois capítulos aparecem em sequência, cada um com SVG completo e lista de passos.
  - Movimento, revelação, ajuste de coluna pela proporção e movimento reduzido continuam valendo, cada capítulo com o seu `viewBox`.
- [ ] **Step 4: Conteúdo do Observer.**
  - `project` é o diagrama atual, sem `code.theory`.
  - `story` é um diagrama novo de 4 a 5 passos, com proporção entre 1,2 e 1,6, usando revelação e mensagens. Cenário: a loja online do exemplo Teoria que já existe.
    - Passo 1: o `Pedido` é pago e precisa avisar e-mail, estoque e nota fiscal.
    - Passo 2: a solução ingênua, com `Pedido.pagar()` chamando os três direto.
    - Passo 3: o problema, porque cada reação nova obriga a mexer em `Pedido`.
    - Passo 4: o `Pedido` publica `PedidoPago` e cada interessado se inscreve.
    - Passo 5: um interessado novo, como pontos de fidelidade, entra sem mexer em `Pedido`, e a analogia fecha a página.
    - Analogia proposta: o sino da cozinha de um restaurante. O cozinheiro toca e quem precisa (garçom, caixa) reage, sem que ele vá atrás de cada um.
    - Nada de produto voltando ao estoque, assinatura de revista ou estação meteorológica.
  - O código da história é a teoria de hoje, ajustada para acender as linhas de cada passo. Se o passo 2 precisar da versão ingênua, ela pode ficar comentada no topo do trecho, ou o trecho pode mostrar as duas.
  - O passo 1 do projeto faz a ponte: "agora o mesmo padrão num sistema de verdade".
  - Nos `.mdx`, o texto "No exemplo da teoria" passa a se referir à história.
- [ ] **Step 5:** Conferir no navegador `/pt/observer/` e `/en/observer/`:
  - seletor de capítulo, Próximo atravessando os dois capítulos, ▶ do início ao fim e Anterior voltando entre capítulos;
  - 1920×1080 sem espaço em branco;
  - mobile com o palco empilhado.
  - Depois, rodar `npm test && npm run build`.
- [ ] **Step 6:** Commits `feat: story and project chapters` e `content: observer story chapter`

---

### Task 7: Página Rate limiter (system design com estado numérico)

**Files:** `src/content/pages/rate-limiter/{pt.mdx,en.mdx,diagram.ts}`

- `kind: system-design`, `order: 110`
- `code.mine`: `portfolio` @ `98e2ddbb…421`, `api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantRateLimiter.java`, `lines: [28, 44]` (`acquire`)
- Nós: `Cliente A`, `Cliente B`, `AssistantRequestFilter`, `AssistantRateLimiter` (sublabel muda: `janela 1 · total 0`), `AssistantService`.
- Passos (6): pedido de A aceito (contadores sobem); A chega ao limite por cliente → `429` com `Retry-After`; B ainda passa; o limite global é atingido e B também recebe 429; a janela vira e os contadores zeram (`window != currentWindow`); teto de `maxClients` (um cliente novo é recusado mesmo com saldo). Os rótulos mostram os contadores mudando via `labels` (contam com `numericTween`), e cada requisição é uma **mensagem** (`429` volta com `reverse`).
- Teoria: rate limiter de janela fixa genérico. O corpo compara com janela deslizante e token bucket, só em texto.

- [ ] **Step 1–4:** mesmo ciclo da Task 6 (diagram → teste falha → mdx → build e conferência no preview → commit `content: rate limiter page`).

---

### Tasks 8–11: Páginas restantes (mesmo ciclo da Task 6, um commit por página)

**Todas as páginas, inclusive a Task 7, têm dois capítulos (Task 6e).** O `diagram.ts` exporta `{ story, project }`. "Passos (essência)" abaixo descreve o capítulo do projeto. A história é um cenário original e cotidiano: problema, solução ingênua, por que falha, o padrão e uma analogia no último passo. O código da história é a antiga "Teoria". No `state`, a história mostra a versão com classes de estado, e o projeto mostra "como eu fiz" com `if`s.

Todos os `commit` são os SHAs das Global Constraints. Antes de fixar `lines`, confira cada intervalo no arquivo naquele commit e aperte-o ao trecho mínimo que mostra o passo.

| Task | slug · kind · order | `code.mine` (repo · path · lines) | Passos (essência) |
|---|---|---|---|
| 8a | `strategy` · pattern · 20 | portfolio · `api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantService.java` · `[18, 40]`; o corpo cita `AssistantModel.java` (interface, 6 linhas) e `GeminiAssistantModel.java:21` | Service recebe `AssistantModel` no construtor → chama `generate` → a implementação Gemini responde → trocar por outra implementação sem mudar o service (nó alternativo `OutroModelo` acende) |
| 8b | `chain-of-responsibility` · pattern · 30 | tutoring-management-system · `src/main/java/com/joaoguilherme/tutoringmanagementsystem/config/JwtAuthenticationFilter.java` · `[30, 39]`; o corpo cita `SecurityConfig.java:38` (`addFilterBefore`) e `AssistantRequestFilter` | Requisição entra → filtro JWT lê o token e autentica → `filterChain.doFilter` passa adiante → próximo filtro → controller; variante: um filtro corta a corrente (401/413) |
| 9a | `state` · pattern · 40 | tutoring-management-system · `…/service/SessionService.java` · `[130, 154]` | **Ficha** (a matrícula) movendo entre caixas de estado. "Como eu fiz": transições de `EnrollmentStatus` com `if`. A aba Teoria mostra a versão refatorada com classes `Confirmed`/`Waitlisted`/`Cancelled`. Passos: matrícula confirmada → cancelar → status muda → regra de transição inválida (`InvalidEnrollmentStatusException`) |
| 9b | `repository` · pattern · 50 | tutoring-management-system · `…/repository/EnrollmentRepository.java` · `[12, 25]` | Service pede dados por um método com nome de negócio → Spring Data gera a consulta → banco → entidade volta; o DTO (`dto/EnrollmentResponse.java`) sai para o controller |
| 10a | `db-queue-retry` · system-design · 120 | portfolio · `api/src/main/java/dev/joaoabreu/portfolioapi/contact/ContactDeliveryWorker.java` · `[22, 61]` | **Fichas** (mensagens) movendo entre `pending`/`sending`/`sent`/`failed`. Mensagem gravada `pending` → worker reivindica com `FOR UPDATE SKIP LOCKED` (lease de 5 min, um segundo worker pula a linha travada) → SMTP ok → `sent`; caminho de falha: backoff `60s << (attempts-1)` → após 5 tentativas `failed` |
| 10b | `scheduled-cache` · system-design · 130 | portfolio · `…/profile/ProfileCardCache.java` · `[32, 50]` | `@Scheduled` a cada 15 min busca no GitHub → snapshot → render com ETag → visitante recebe do cache → `If-None-Match` → 304; o GitHub fora do ar mantém o último snapshot. Link para a página `observer`, porque é o mesmo arquivo |
| 11a | `waitlist-promotion` · system-design · 140 | tutoring-management-system · `…/service/SessionService.java` · `[146, 165]` | **Fichas** (alunos). Sessão cheia → aluno entra na fila (posição) → um confirmado cancela → o primeiro da fila é promovido e notificado (`SPOT_PROMOTED`) → posições renumeradas |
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
