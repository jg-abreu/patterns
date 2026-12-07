# Deploy

O site fica em https://patterns.joaoabreu.dev, no mesmo servidor do portfólio (Lightsail, nginx, atrás da
Cloudflare). A infraestrutura desse servidor está descrita no `deploy/README.md` do repositório `portfolio`.

Cada push na `main` (e o `workflow_dispatch`) roda `.github/workflows/deploy.yml`: `npm ci`, `npm run build`
(que roda os testes e o `astro check` antes do build, com `GITHUB_TOKEN`) e `rsync` de `dist/` para
`/var/www/patterns/` no servidor. Não há `schedule`, porque os snippets apontam para commits fixos. A
configuração do nginx está em [`nginx/patterns.conf`](nginx/patterns.conf).

## Passos únicos

Faça nesta ordem. O deploy só dispara no passo 7; antes disso, o servidor e os segredos já precisam estar
prontos, senão o primeiro deploy falha.

1. **Criar o repositório** `jg-abreu/patterns` no GitHub, vazio (sem README, licença nem `.gitignore`), e
   enviar a branch de trabalho, que não dispara o deploy:

   ```sh
   git remote add origin git@github.com:jg-abreu/patterns.git
   git push -u origin feat/patterns-site-v1
   ```

2. **Cadastrar os 3 segredos** em *Settings → Secrets and variables → Actions* do repositório `patterns`.
   Um segredo do GitHub não pode ser lido de volta, então os valores não saem do repositório `portfolio`:
   saem dos mesmos lugares de onde vieram lá (`deploy/README.md` do portfólio, seção "Automatic deploys").

   | Segredo | Valor |
   |---|---|
   | `DEPLOY_SSH_KEY` | a chave privada `~/.ssh/portfolio_deploy` (passo 6 do README do portfólio), o arquivo inteiro. É a mesma chave: o usuário `deploy` do servidor já a aceita |
   | `DEPLOY_HOST` | o IP estático do servidor (Lightsail, `portfolio-v2-ip`), o mesmo do portfólio |
   | `DEPLOY_KNOWN_HOSTS` | a linha `ssh-ed25519` do servidor, de `ssh-keygen -F <ip>`, depois de ter conectado uma vez e conferido a impressão digital |

3. **Criar o registro DNS** `patterns` na Cloudflare: `A patterns` → o IP estático, com o proxy ligado
   (nuvem laranja), como os outros registros do domínio.

4. **Conferir se o certificado de origem cobre o subdomínio**, no servidor. A pasta `/etc/ssl/cloudflare`
   tem modo 700, então o comando precisa de `sudo`:

   ```sh
   sudo openssl x509 -in /etc/ssl/cloudflare/joaoabreu.dev.pem -noout -ext subjectAltName
   ```

   A saída precisa listar `*.joaoabreu.dev` (ou `patterns.joaoabreu.dev`). Se não listar, emita um novo
   certificado de origem na Cloudflare que cubra o subdomínio e troque os arquivos `.pem` e `.key`.

5. **Criar a pasta do site** com dono `deploy`, no servidor:

   ```sh
   sudo install -d -m 755 -o deploy -g deploy /var/www/patterns
   ```

6. **Instalar o `patterns.conf`.** Copie o arquivo com `scp` em vez de colar no terminal (colagens longas
   chegam quebradas):

   ```sh
   scp -i ~/.ssh/<chave> deploy/nginx/patterns.conf ubuntu@<ip>:/tmp/patterns
   ```

   No servidor:

   ```sh
   sudo install -m 644 /tmp/patterns /etc/nginx/sites-available/patterns
   sudo ln -s /etc/nginx/sites-available/patterns /etc/nginx/sites-enabled/patterns
   sudo nginx -t && sudo systemctl reload nginx
   ```

7. **Por último, fazer o merge na `main` e enviar a `main`** (a branch padrão do repositório). É esse push
   que dispara o primeiro deploy:

   ```sh
   git checkout main
   git merge feat/patterns-site-v1
   git push -u origin main
   ```

   Se o repositório tiver ficado com outra branch padrão, troque para `main` em *Settings → General*. Se
   precisar rodar de novo sem um push, use *Actions → Deploy → Run workflow* (`workflow_dispatch`).

8. **Conferir o resultado:**

   ```sh
   # 301 com location: /en/
   curl -sI https://patterns.joaoabreu.dev/
   # maior que 0
   curl -s https://patterns.joaoabreu.dev/en/observer/ | grep -c 'data-line'
   # lista com os slugs
   curl -s https://patterns.joaoabreu.dev/index.json
   # 404, com a página bilíngue de src/pages/404.astro
   curl -si https://patterns.joaoabreu.dev/nao-existe | head -n 1
   # robots.txt com o endereço do sitemap
   curl -s https://patterns.joaoabreu.dev/robots.txt
   ```

## Mudar a configuração do nginx

Edite `nginx/patterns.conf` aqui e repita o passo 6. Rode sempre `nginx -t` antes do reload: um reload com
arquivo quebrado é recusado, mas um restart derrubaria o site (e o portfólio, que divide o mesmo nginx).
