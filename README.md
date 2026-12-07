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

Cada push na `main` (e o `workflow_dispatch`) roda `.github/workflows/deploy.yml`: `npm ci`, `npm test`,
`npm run build` (com `GITHUB_TOKEN`) e `rsync` de `dist/` para `/var/www/patterns/` no servidor. Não há
`schedule`, porque os snippets apontam para commits fixos. O nginx está em `deploy/nginx/patterns.conf`.

### Passos únicos (João)

1. Criar o repositório `jg-abreu/patterns` no GitHub e enviar a branch:
   `git remote add origin git@github.com:jg-abreu/patterns.git` e `git push -u origin feat/patterns-site-v1`.
   O workflow só dispara em push na `main`, então faça o merge na `main` ou use o `workflow_dispatch`.
2. No Cloudflare, criar o registro DNS `patterns` apontando para o servidor, com o proxy ligado (nuvem laranja).
3. Conferir se o certificado de origem cobre o subdomínio, no servidor:
   `openssl x509 -in /etc/ssl/cloudflare/joaoabreu.dev.pem -noout -ext subjectAltName`.
   A saída precisa listar `*.joaoabreu.dev` (ou `patterns.joaoabreu.dev`). Se não listar, emita um novo
   certificado de origem no Cloudflare que cubra o subdomínio e troque os arquivos `.pem` e `.key`.
4. Criar a pasta do site com dono `deploy`:
   `sudo install -d -o deploy -g deploy /var/www/patterns`.
5. Instalar o `patterns.conf`: copiar `deploy/nginx/patterns.conf` para `/etc/nginx/sites-available/patterns`
   e criar o link `sudo ln -s /etc/nginx/sites-available/patterns /etc/nginx/sites-enabled/patterns`.
6. Validar e recarregar: `sudo nginx -t && sudo systemctl reload nginx`.
7. Cadastrar 3 segredos em Settings, Secrets and variables, Actions do repositório `patterns`, com os mesmos
   nomes e valores do portfólio: `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` e `DEPLOY_HOST`.
8. Rodar o workflow: aba Actions, Deploy, Run workflow (`workflow_dispatch`).
9. Conferir o resultado (não foram executados ainda):

   ```sh
   # 301 com location: /en/
   curl -sI https://patterns.joaoabreu.dev/
   # maior que 0
   curl -s https://patterns.joaoabreu.dev/en/observer/ | grep -c 'data-line'
   # lista com os slugs
   curl -s https://patterns.joaoabreu.dev/index.json
   ```
