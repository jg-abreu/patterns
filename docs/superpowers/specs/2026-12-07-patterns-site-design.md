# patterns.joaoabreu.dev — design

Data: 2026-12-07 · Autor: João (decisões) + Claude (propostas marcadas como "proposta")

## 1. Intenção e porquê

Um site que explica **design patterns** e **system design** com **diagramas animados passo a passo**, ligando cada conceito ao **código real** dos projetos do João no GitHub.

Por que existe, em ordem de peso:

1. **Estudo pessoal.** Modelar cada padrão em passos obriga a entendê-lo de verdade.
2. **Vitrine.** Quem avalia o João (recrutadores, entrevistadores) vê teoria e prática juntas: "este é o padrão, e aqui está onde eu usei, neste arquivo".
3. **Material de estudo para outros.** É bônus, mas exige conteúdo claro e um site encontrável no Google.

O diferencial em relação a Refactoring.Guru, patterns.dev etc. é a aba **"No meu projeto"**, com código real de uma pessoa, versionado e com link.

## 2. Objetivos, não objetivos, antiobjetivos

**Objetivos (v1)**
- Site estático em `patterns.joaoabreu.dev`, bilíngue PT/EN desde o primeiro dia.
- Cerca de 10 páginas, todas com exemplo real (lista na seção 6).
- Todas as páginas no formato "modelo C" (seção 4).
- Ligação nos dois sentidos com o portfólio (`joaoabreu.dev`).
- Criar uma página nova = escrever conteúdo e dados, sem programar animação.

**Não objetivos (v1)**
- Catálogo completo do GoF ou de system design.
- Contas, comentários, busca no servidor, painel de administração.
- Simulações livres (arrastar, mudar parâmetros, física). O leitor só avança, volta ou aperta **▶ Reproduzir** (seção 7.8).
- Exercícios, quizzes, progresso do leitor.

**Antiobjetivos (fracasso mesmo que funcione)**
- Parecer documentação estática ou cópia do Refactoring.Guru.
- Trecho em "No meu projeto" que não bate com o repositório, ou link quebrado. A credibilidade da vitrine depende disso.
- Página que só funciona com o diagrama: a narração sozinha precisa explicar o conceito (acessibilidade e leitores de tela).
- Texto em inglês que soa como tradução automática ruim. É vitrine para recrutadores de fora.

## 3. Restrições

- **Stack:** Astro, a mesma do portfólio (`jg-abreu/portfolio`, Astro 7, rotas `[locale]`).
- **Hospedagem:** o mesmo servidor do portfólio. Um bloco novo no nginx (ver `portfolio/deploy/nginx/`) e um workflow de deploy no GitHub Actions no mesmo estilo de `portfolio/.github/workflows/deploy.yml`.
- **Saída 100% estática.** Sem backend novo.
- **Mobile:** o layout empilha (diagrama em cima, narração e código embaixo) e continua sincronizado.
- **Acessibilidade:** avançar e voltar pelo teclado (← →); `prefers-reduced-motion` desliga a animação das setas (os estados continuam mudando); os passos ficam legíveis como lista sem JavaScript.

## 4. Formato da página (decidido: "modelo C")

```
┌───────────────────────────┬──────────────────────┐
│  [diagrama SVG animado]   │ 3. Título do passo   │
│                           │ Narração (2–3 linhas)│
│                           ├──────────────────────┤
│                           │ [Teoria][No meu proj]│
│  ◀ Anterior  Próximo ▶ ●●○│ código, linhas acesas│
└───────────────────────────┴──────────────────────┘
  Embaixo: texto livre (quando usar, prós e contras, link para o repo)
```

- Diagrama: caixas (classes, objetos ou serviços) e setas (chamadas, eventos, fluxo de dados). Cada passo define o que acende, quais setas animam e quais rótulos mudam (ex.: `status: aberto → pago`).
- Narração: título e texto do passo.
- Código, duas abas:
  - **Teoria:** exemplo genérico e curto.
  - **No meu projeto:** trecho real do GitHub, com link para o arquivo nas linhas certas, fixado num commit.
  - Em cada passo, as linhas daquele passo acendem na aba ativa.
- A aba "No meu projeto" só aparece quando há exemplo real. Na v1, todas as páginas têm um.
- **Palco em tela cheia** (adendo de 2026-12-07, pedido do João: "sem parte em branco"). O player ocupa a largura toda da janela e a altura visível abaixo do cabeçalho (`100dvh` menos o cabeçalho), sem sobrar espaço vazio em nenhuma coluna:
  - **Coluna do diagrama** (cerca de 60%): o SVG cresce para preencher a altura e a largura disponíveis, mantendo a proporção e centralizado, com os controles colados embaixo.
  - **Coluna da direita**: a narração em cima, na altura do conteúdo. As abas e o código ocupam **todo o resto da altura**, com rolagem interna, e a linha destacada é rolada para a vista.
  - Título e resumo da página ficam numa faixa compacta acima do palco. O texto livre (quando usar, prós e contras, onde aparece) vem depois, ao rolar a página.
  - Abaixo de 760px, o palco empilha e cada parte fica com a altura do próprio conteúdo.
  - A largura da coluna do diagrama vem da proporção do diagrama, entre 45% e 70% da largura. Para isso fechar sem sobras, todo diagrama tem proporção `w/h` entre 1,2 e 1,6, e o validador garante isso.
- **Dois capítulos por página** (adendo de 2026-12-07, pedido do João: "primeiro a historinha e depois a aplicação real"; formato animado escolhido por ele). As abas Teoria e No meu projeto viram os dois capítulos da página, e cada capítulo tem o seu próprio diagrama animado:
  - **Capítulo 1, A história** (EN: *The story*): um cenário inventado e cotidiano. Começa pelo problema, mostra a solução ingênua e por que ela falha, e chega no padrão. O código ao lado é o exemplo didático em Java (o antigo "Teoria"). O último passo fecha com uma **analogia do mundo real** em uma ou duas frases.
  - **Capítulo 2, No meu projeto** (EN: *In my project*): o diagrama do sistema real, com o trecho do GitHub e o link.
  - As histórias e analogias são **originais**. Não reaproveitar cenários, personagens ou analogias de outros sites e livros: nada de cliente esperando produto voltar ao estoque, assinatura de revista ou jornal, ou estação meteorológica no Observer.
  - O seletor de capítulo fica no topo do palco, no lugar das abas. Cada capítulo tem a sua contagem de passos (ex.: "A história · passo 2 de 5").
  - Na sequência, depois do último passo da história, **Próximo** e **▶** passam para o passo 1 do capítulo 2, e **Anterior** no passo 1 do capítulo 2 volta para o último passo da história. A narração desse passo 1 faz a ponte ("agora o mesmo padrão num sistema de verdade").
  - A revelação progressiva, o movimento e a regra de proporção (1,2 a 1,6) valem para os dois diagramas, cada um com o seu `viewBox`.
  - Sem JS, os dois capítulos aparecem um depois do outro, cada um com o SVG completo e a lista de passos.
- Mockup de referência: `docs/superpowers/mockups/layout-passo-a-passo.html`, card C.

## 5. Abordagens consideradas

| | Abordagem | Ganha | Perde |
|---|---|---|---|
| **Escolhida** | **Astro + diagramas como dados**, com um componente SVG genérico e um script pequeno no cliente | Stack conhecida; i18n e deploy já resolvidos no portfólio; estático, rápido, indexável; página nova = dados | Animações limitadas ao vocabulário do componente |
| | React + Vite + React Flow/Framer Motion | Animações mais ricas | SPA indexa pior; mais uma stack; i18n e deploy do zero |
| | Astro + Mermaid com destaque por passo | Escrita rápida em texto | Pouco controle de layout; setas animadas difíceis; cara de documentação |

O João escolheu a primeira. Se uma página precisar de algo fora do vocabulário, ela pode ter uma "ilha" própria (componente React só naquela página), sem mudar a arquitetura.

## 6. Conteúdo da v1

Todos os exemplos foram encontrados nos repositórios (commit atual de `main` em 2026-12-07).

**Repositório de origem (decisão do Claude, após a revisão):** `jg-abreu/portfolio-api` e `jg-abreu/tutoring-management` estão **arquivados**. A API do portfólio agora vive em `jg-abreu/portfolio`, na pasta `api/`, com o mesmo código. Todos os trechos e links usam **`jg-abreu/portfolio`**, com os caminhos `api/src/main/java/dev/joaoabreu/portfolioapi/...`, para nenhum recrutador cair num repositório com o aviso de arquivado. Nas tabelas abaixo, "`portfolio-api`:" quer dizer esse caminho dentro de `portfolio`.

**Design patterns**
| Página | Exemplo real |
|---|---|
| Observer | `portfolio-api`: `profile/ProfileCardCache.java` escuta `ProfileCardSettingsService.Published` com `@TransactionalEventListener` |
| Strategy / Adapter | `portfolio-api`: interface `assistant/AssistantModel.java` com a implementação `GeminiAssistantModel.java` |
| Chain of Responsibility | `tutoring-management-system`: `config/JwtAuthenticationFilter.java` + `SecurityConfig` (`addFilterBefore`); `portfolio-api`: `AssistantRequestFilter`, `ContactSubmissionFilter` |
| State | `tutoring-management-system`: `service/SessionService.java` (transições de `EnrollmentStatus` com `if`s). Página no formato **"como eu fiz × como ficaria com State"**; a aba Teoria mostra a versão refatorada |
| Repository (+ DTO) | `tutoring-management-system`: `repository/*`, `dto/*` |

**System design**
| Página | Exemplo real |
|---|---|
| Rate limiter (janela fixa) | `portfolio-api`: `assistant/AssistantRateLimiter.java` (limite por cliente, global, teto de clientes, `Retry-After`) |
| Banco como fila + retry | `portfolio-api`: `contact/ContactDeliveryWorker.java` (`FOR UPDATE SKIP LOCKED`, lease de 5 min, backoff exponencial, até 5 tentativas) |
| Cache com atualização agendada | `portfolio-api`: `ProfileCardCache` (`@Scheduled` a cada 15 min, ETag) |
| Fila de espera com promoção | `tutoring-management-system`: `SessionService.cancelEnrollment` (promove o primeiro e grava `Notification`) |
| Deploy do portfólio | `portfolio`: `deploy/nginx/*`, `api/compose.production.yaml`, `.github/workflows/deploy.yml` |

**Ordem proposta:** Observer primeiro, porque valida todo o vocabulário do diagrama (caixas, setas que pulsam, rótulo que muda). Depois o rate limiter, que valida um diagrama de system design com estado numérico (contadores). Depois as demais.

## 7. Como funciona (decidido + propostas)

### 7.1 Conteúdo
- Uma pasta por página: `src/content/pages/<slug>/` contendo:
  - `pt.mdx` e `en.mdx`: frontmatter (título, resumo, tipo `pattern | system-design`, tags, projetos relacionados) e o texto livre de baixo.
  - `diagram.ts` (ou `.json`): a definição do diagrama e dos passos. Os textos dos passos ficam aqui, com `pt` e `en` lado a lado, para a tradução nunca ficar com um número de passos diferente.
- Rotas no padrão do portfólio: `/pt/<slug>`, `/en/<slug>`, índice em `/pt/` e `/en/`.
- **Idioma padrão igual ao do portfólio (decisão do Claude, após a revisão):** `defaultLocale: 'en'`, `prefixDefaultLocale: true`, **sem detecção do idioma do navegador**. O nginx responde `/` com 301 para `/en/`, como em `portfolio/astro.config.mjs`. Há um seletor PT/EN visível em todas as páginas, e o hreflang/`x-default` aponta para EN. Os links vindos do portfólio preservam o idioma de quem está navegando.
- **Slug igual nos dois idiomas** (proposta), em inglês (`observer`, `rate-limiter`), para os links entre idiomas e os links vindos do portfólio serem triviais.

### 7.2 Modelo do diagrama (proposta, o construtor pode ajustar)
```ts
{
  viewBox: [w, h],
  nodes: [{ id, label: {pt, en}, sublabel?: {pt, en}, x, y, w, h, kind?: 'class'|'object'|'service'|'db'|'queue'|'client' }],
  edges: [{ id, from, to, label?: {pt, en}, curve? }],
  steps: [{
    title: {pt, en}, text: {pt, en},
    nodes?: { [id]: 'active' | 'done' | 'dim' },
    edges?: { [id]: 'idle' | 'static' | 'flow' },   // flow = seta animada
    labels?: { [nodeId]: {pt, en} },                // troca o sublabel (ex.: status)
    code: { theory?: number[], mine?: number[] }    // linhas a acender, relativas ao trecho
  }],
  code: {
    theory: { lang, source },                       // inline; Java por padrão (proposta, combina com os projetos)
    mine?:  { repo, path, commit, lines: [start, end], lang }
  }
}
```
**Com os capítulos (adendo de 2026-12-07):** `diagram.ts` exporta `{ story: Diagram, project: Diagram }`. A história tem só `code.theory`, e os passos dela só `code.theory`. O projeto tem só `code.mine`, e os passos dele só `code.mine`. O validador confere isso e valida cada capítulo pelas regras de sempre, com o capítulo no prefixo do erro (`observer/story: ...`).

Um único componente Astro desenha o SVG estático (funciona sem JS) e um script no cliente aplica o estado de cada passo trocando classes CSS. Não usar biblioteca de animação: CSS (`stroke-dashoffset`, transições) basta.

### 7.3 Código "No meu projeto"
- No build, buscar `https://raw.githubusercontent.com/jg-abreu/<repo>/<commit>/<path>` e recortar `lines`.
- **Fixado num commit SHA**, nunca num branch, para o trecho e o link nunca mudarem sem querer.
- Link exibido: `https://github.com/jg-abreu/<repo>/blob/<commit>/<path>#L<start>-L<end>`.
- Se o fetch falhar ou o recorte vier vazio, **o build falha**, porque trecho quebrado é antiobjetivo. Guardar em cache local (ex.: `.cache/snippets/`) para builds repetidos não dependerem da rede.
- Todos os repositórios citados são públicos. Se algum virar privado, o build precisa de um token. Isso fica para o construtor, se acontecer.
- Destaque de sintaxe: o Shiki do próprio Astro, renderizando linha a linha para poder acender as linhas.

### 7.4 Índice
- Página inicial com dois grupos (Design patterns, System design), cada item com um resumo de uma linha e etiquetas dos projetos onde aparece.
- Filtro por projeto, feito no cliente (proposta, opcional na v1).

### 7.5 Ligação com o portfólio
- No site de patterns: cada página termina com "Onde aparece" e links para o repositório e para a página do projeto no portfólio (`joaoabreu.dev/<locale>/projects/<id>`).
- Os ids das páginas de projeto do portfólio vêm da API/admin (`joaoabreu.dev/api/projects`), não do repositório. O construtor confirma os ids reais antes de gravar os links, e um projeto sem página no portfólio leva só ao GitHub.
- No portfólio (mudança separada, no repo `portfolio`): a página de projeto ganha uma linha "Padrões usados aqui" com links para `patterns.joaoabreu.dev/<locale>/<slug>`. A fonte dessa lista fica para o construtor. Proposta: o site de patterns gera um `index.json` (slug → projetos) no build, e o portfólio o lê no build dele.

### 7.6 Repositório e deploy
- **Repositório novo `jg-abreu/patterns`** (proposta). Separado do `portfolio` para ter README e histórico próprios, já que também serve de vitrine.
- Deploy: GitHub Actions faz o build e publica no mesmo servidor, seguindo o mesmo mecanismo de `portfolio/.github/workflows/deploy.yml`. Bloco nginx novo para `patterns.joaoabreu.dev` + TLS, seguindo `portfolio/deploy/nginx/portfolio-v2.conf`. Registro DNS do subdomínio: o João cria.

### 7.7 Visual
- Mesma linguagem visual do portfólio (cores, fontes), para parecer da mesma família, mas com identidade própria no cabeçalho (proposta).
- Tema claro e escuro, se o portfólio tiver os dois.

### 7.8 Movimento (adendo de 2026-12-07, decidido pelo João: os três níveis)

O player mostra, além do *onde*, **o que viaja e o que muda de lugar**. Tudo em SVG + JS/CSS, sem biblioteca de animação.

1. **Mensagens pelas setas.** Um passo pode declarar `messages: [{ edge, label?, reverse?, wave? }]`. Ao **entrar** no passo avançando (Próximo, →, ▶), um "pacote" (pílula com rótulo) percorre o caminho da seta de `from` até `to` (ou ao contrário, com `reverse`). Mensagens com o mesmo `wave` (padrão 0) andam juntas; as ondas andam em ordem crescente. Cada viagem dura cerca de 800 ms. Ao voltar um passo, ou ao pular por clique, não há viagem: o estado final aparece direto.
2. **Transições vivas.**
   - Quando um rótulo muda e os dois textos só diferem em números (`total 3` → `total 4`), os números contam até o valor novo. Nos outros casos, o rótulo troca com um fade.
   - A caixa cujo estado muda dá um "pulso" curto.
3. **Fichas que mudam de lugar.** O diagrama pode declarar `tokens: [{ id, label, kind? }]`, que são itens móveis (um aluno, uma mensagem, uma matrícula). Cada passo pode posicioná-los com `tokens: { [id]: { at: nodeId, slot?: number } | null }`.
   - `at` é a caixa onde a ficha fica, e `slot` é a posição dentro dela (0, 1, 2…, em fila).
   - `null` esconde a ficha.
   - Como os `labels`, as posições **acumulam**: uma ficha não citada num passo continua onde estava.
   - A ficha desliza da posição antiga para a nova.
4. **▶ Reproduzir / ⏸ Pausar.** Avança sozinho, espera as viagens terminarem e dá uma pausa de leitura (cerca de 2,5 s) entre passos. Para no último passo. Qualquer interação manual (clique, tecla, troca de aba) pausa.
5. **Movimento reduzido.** Com `prefers-reduced-motion: reduce`, nada viaja nem conta: mensagens, fichas e números aparecem direto no estado final. O ▶ continua funcionando.
6. **Sem JS.** O SVG mostra o passo 1 com as fichas nas posições dele, e a lista de passos continua completa.

7. **Revelação progressiva** (adendo, pedido do João: "sem seta antes da hora", "no final deixa tudo").
   - Cada caixa e cada seta só aparecem a partir do passo em que entram em cena. Antes disso, não aparecem: nada de caixa apagada ou seta tracejada esperando.
   - O passo de entrada (1-based) é calculado: o primeiro passo que cita o elemento em `nodes`, `edges`, `labels`, `messages` ou `tokens.at`. Uma seta entra no máximo entre o próprio passo e o das duas caixas. Uma caixa entra no mínimo entre o próprio passo e o de qualquer seta ligada a ela.
   - O autor pode forçar com `appearAt?: number` na caixa ou na seta.
   - **No último passo tudo fica visível**, inclusive o que nunca foi citado.
   - Ao entrar, a caixa faz fade com um leve aumento de escala, e a seta se desenha da origem ao destino, com o rótulo fazendo fade junto. Uma mensagem do mesmo passo só sai depois que a seta terminou de se desenhar.
   - Ao voltar, somem os elementos que ainda não entraram. Com movimento reduzido, tudo aparece e some sem animação.
   - Sem JS, o SVG mostra o diagrama completo.

Uso previsto: o Observer usa mensagens. O rate limiter usa mensagens e contadores. A fila de espera, o banco como fila e o State usam fichas.

## 8. Fica a cargo do construtor
- Coordenadas e desenho de cada diagrama; o número de passos (4 a 6 por página como referência).
- Estrutura interna dos componentes e scripts; nomes de arquivos fora do que está acima.
- Metadados de SEO, Open Graph, sitemap (o portfólio já usa `@astrojs/sitemap`).
- Testes: no mínimo, a validação dos dados de cada diagrama no build (ids de nós e setas existentes, mesmo número de passos em PT e EN, linhas de código dentro do trecho) e um teste do recorte de snippets.
- A redação final dos textos. O João revisa cada página, porque escrever é parte do estudo.
