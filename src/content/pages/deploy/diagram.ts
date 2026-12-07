import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: the website of a neighborhood swimming pool (lane times, closures), kept by a volunteer.
// The commented-out loop on top is the naive version (steps 1-2): files sent one by one by FTP into
// the live folder. The rest builds the whole site in CI, copies it next to the live one and swaps a
// symbolic link in a single atomic rename.
const theory = `// naive: the volunteer sends the changed files one by one into the live folder
// for (Path arquivo : alterados) {
//     ftp.enviar(arquivo, "/var/www/piscina/" + arquivo);
// }

class Publicacao {
    private final GeradorDeSite gerador;
    private final Servidor servidor;

    // runs in CI on every push to main, from a clean checkout of the repository
    void aoReceberPush(Path checkout, String versao) throws IOException {
        Path pronto = Files.createTempDirectory("piscina-" + versao);
        gerador.gerar(checkout, pronto);              // throws if any page fails: nothing is sent

        String release = "releases/" + versao;
        servidor.copiar(pronto, release);             // lands next to the live site, unseen
        servidor.trocarLink("atual", release);        // one rename: every page switches together
        servidor.apagarReleasesAntigas(2);            // old files go last
    }
}

class Servidor {
    private final Path raiz = Path.of("/srv/piscina"); // the web server reads raiz/atual

    void trocarLink(String nome, String alvo) throws IOException {
        Path novo = raiz.resolve(nome + ".novo");
        Files.deleteIfExists(novo);
        Files.createSymbolicLink(novo, raiz.resolve(alvo));
        Files.move(novo, raiz.resolve(nome), StandardCopyOption.ATOMIC_MOVE);
    }
    // copiar() and apagarReleasesAntigas() omitted
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// Every box is 100 tall: the boxes that hold tokens need it (sublabel + token band), and the
// rest match them.
const box = (id: string, label: [string, string], sub: [string, string], x: number, y: number, w: number, kind: 'client' | 'service' | 'object') => ({
	id,
	label: L(label[0], label[1]),
	sublabel: L(sub[0], sub[1]),
	x,
	y: y - 14, // grown 28 around the same center so tokens get room below
	w,
	h: 128,
	kind,
});

// Story layout: the volunteer top left, CI top right, the server in the middle under both, and the
// visitor under the server. The naive FTP arrow goes straight from the volunteer to the server.
const story: Diagram = {
	viewBox: [740, 510],
	nodes: [
		box('voluntaria', ['Voluntária', 'Volunteer'], ['notebook', 'laptop'], 20, 30, 230, 'client'),
		box('servidor', ['Servidor', 'Server'], ['/srv/piscina/atual', '/srv/piscina/atual'], 255, 210, 230, 'service'),
		box('visitante', ['Nadador', 'Swimmer'], ['abre o site', 'opens the site'], 255, 390, 230, 'client'),
		box('ci', ['Build (CI)', 'Build (CI)'], ['checkout limpo', 'clean checkout'], 490, 30, 230, 'service'),
	],
	edges: [
		{ id: 'ftp', from: 'voluntaria', to: 'servidor' },
		{ id: 'visita', from: 'visitante', to: 'servidor' },
		{ id: 'push', from: 'voluntaria', to: 'ci' },
		{ id: 'release', from: 'ci', to: 'servidor' },
	],
	tokens: [
		{ id: 'v7', label: L('v7', 'v7') },
		{ id: 'v8', label: L('v8', 'v8') },
	],
	steps: [
		{
			title: L('Cada correção vai direto para o ar', 'Every fix goes straight to the live site'),
			text: L(
				'A piscina do bairro tem um site com os horários das raias e os avisos. Uma voluntária edita as páginas no notebook dela e manda os arquivos alterados por FTP, um por um, para a pasta que o servidor está mostrando.',
				'The neighborhood pool has a website with lane times and notices. A volunteer edits the pages on her laptop and sends the changed files by FTP, one by one, into the folder the server is showing.',
			),
			nodes: { voluntaria: 'active', servidor: 'active', visitante: 'active' },
			edges: { ftp: 'flow', visita: 'flow' },
			tokens: { v7: { at: 'servidor' } },
			messages: [msg('ftp', 'horarios.html', 'horarios.html', 0), msg('visita', 'GET /horarios', 'GET /horarios', 1)],
			code: { theory: [2, 3, 4] },
		},
		{
			title: L('Um nadador pega o site pela metade', 'A swimmer catches the site halfway'),
			text: L(
				'A versão nova tem 40 arquivos e leva dois minutos para subir. No meio, um nadador abre a página: o index.html novo já aponta para estilo-v8.css, que ainda não chegou, e o aviso de "fechada no sábado" aparece numa página e não na outra. E o arquivo que ficou esquecido no notebook nunca sobe.',
				'The new version has 40 files and takes two minutes to upload. Halfway through, a swimmer opens the page: the new index.html already points to estilo-v8.css, which has not arrived yet, and the "closed on Saturday" notice shows on one page but not on another. And the file left behind on the laptop never goes up.',
			),
			nodes: { voluntaria: 'active', servidor: 'dim', visitante: 'active' },
			edges: { ftp: 'flow', visita: 'flow' },
			labels: { servidor: L('metade v7, metade v8', 'half v7, half v8') },
			messages: [msg('ftp', 'index.html', 'index.html', 0), msg('visita', 'GET /', 'GET /', 1), msg('visita', 'sem estilo-v8.css', 'no estilo-v8.css', 2, true)],
			code: { theory: [3] },
		},
		{
			title: L('O site é montado longe do público', 'The site is built away from the public'),
			text: L(
				'Agora a voluntária só faz push na main. Um build no CI parte de um checkout limpo e gera o site inteiro numa pasta temporária. Se alguma página falhar, a exceção para tudo ali mesmo, e nada chega ao servidor.',
				'Now the volunteer only pushes to main. A CI build starts from a clean checkout and generates the whole site in a temporary folder. If any page fails, the exception stops everything right there, and nothing reaches the server.',
			),
			nodes: { voluntaria: 'active', ci: 'active', servidor: 'active', visitante: 'active' },
			edges: { ftp: 'idle', push: 'flow', visita: 'flow' },
			tokens: { v8: { at: 'ci' } },
			messages: [msg('push', 'git push main', 'git push main', 0)],
			code: { theory: [10, 11, 12, 13] },
		},
		{
			title: L('Chega inteiro, troca de uma vez', 'It arrives whole and switches at once'),
			text: L(
				'O CI copia a v8 para releases/v8, ao lado da que está no ar; ninguém vê essa pasta ainda. Depois cria um link novo e o renomeia por cima de "atual" com ATOMIC_MOVE: um único rename, e todas as páginas passam juntas para a v8.',
				'CI copies v8 into releases/v8, next to the live one; nobody sees that folder yet. Then it creates a new link and renames it over "atual" with ATOMIC_MOVE: a single rename, and every page moves to v8 together.',
			),
			nodes: { voluntaria: 'done', ci: 'active', servidor: 'active', visitante: 'active' },
			edges: { ftp: 'idle', push: 'static', release: 'flow', visita: 'static' },
			labels: { servidor: L('atual → v8', 'atual → v8') },
			tokens: { v8: { at: 'servidor', slot: 1 } },
			messages: [msg('release', 'copiar(v8)', 'copiar(v8)', 0), msg('release', 'trocarLink()', 'trocarLink()', 1)],
			code: { theory: [15, 16, 17, 26, 28, 29] },
		},
		{
			title: L('A versão velha sai por último', 'The old version leaves last'),
			text: L(
				'Só depois da troca as releases antigas são apagadas, e o nadador recebe a v8 completa. É como o quadro de horários do ponto de ônibus: a empresa imprime a folha nova inteira na garagem e troca a folha da moldura num gesto só, em vez de corrigir a antiga com caneta enquanto alguém lê.',
				'Only after the switch are the old releases deleted, and the swimmer gets the complete v8. It is like the timetable at a bus stop: the company prints the whole new sheet at the depot and swaps the sheet in the frame in one move, instead of fixing the old one with a pen while someone is reading it.',
			),
			nodes: { voluntaria: 'done', ci: 'done', servidor: 'active', visitante: 'active' },
			edges: { ftp: 'idle', push: 'static', release: 'static', visita: 'flow' },
			labels: { servidor: L('só a v8', 'only v8') },
			tokens: { v7: null, v8: { at: 'servidor', slot: 0 } },
			messages: [msg('visita', 'GET /', 'GET /', 0), msg('visita', 'v8 completa', 'all of v8', 1, true)],
			code: { theory: [18] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: .github/workflows/deploy.yml lines 40-71. Relative line = file line - 39: 1 npm ci,
// 3-4 the comment on the API, 5 npm run build, 7 GITHUB_TOKEN, 8-10 the three API URLs,
// 14-22 "Set up SSH" (16-17 the secrets, 19-22 the files), 24-25 the comment on rsync,
// 26-32 "Copy dist/ to the server" (28 DEPLOY_HOST, 30 rsync flags, 31 ssh options, 32 destination).
// nginx, Cloudflare and Compose live in deploy/nginx/portfolio.conf and api/compose.production.yaml,
// outside the snippet; the steps that show them cite those files in the text.
const project: Diagram = {
	viewBox: [760, 520],
	nodes: [
		box('repo', ['Repositório', 'Repository'], ['push na main', 'push to main'], 20, 30, 220, 'client'),
		box('actions', ['GitHub Actions', 'GitHub Actions'], ['job deploy', 'deploy job'], 270, 30, 220, 'service'),
		box('nginx', ['nginx', 'nginx'], ['/var/www/portfolio', '/var/www/portfolio'], 270, 210, 220, 'service'),
		box('visitor', ['Visitante', 'Visitor'], ['joaoabreu.dev', 'joaoabreu.dev'], 20, 390, 220, 'client'),
		box('cloudflare', ['Cloudflare', 'Cloudflare'], ['proxy + TLS', 'proxy + TLS'], 270, 390, 220, 'service'),
		box('apiA', ['Spring · api', 'Spring · api'], ['Compose · :8080', 'Compose · :8080'], 520, 138, 220, 'service'),
		box('apiB', ['Spring · api-b', 'Spring · api-b'], ['Compose · :8081', 'Compose · :8081'], 520, 282, 220, 'service'),
	],
	edges: [
		{ id: 'push', from: 'repo', to: 'actions' },
		{ id: 'rsync', from: 'actions', to: 'nginx' },
		{ id: 'get', from: 'visitor', to: 'cloudflare' },
		{ id: 'origin', from: 'cloudflare', to: 'nginx' },
		{ id: 'toA', from: 'nginx', to: 'apiA' },
		{ id: 'toB', from: 'nginx', to: 'apiB' },
	],
	tokens: [
		{ id: 'live', label: L('no ar', 'live') },
		{ id: 'dist', label: L('dist/', 'dist/') },
	],
	steps: [
		{
			title: L('Push na main, e o Actions monta o site', 'A push to main, and Actions builds the site'),
			text: L(
				'Agora no meu portfólio. Um push na main dispara o workflow Deploy, a não ser que só mude api/**. Ele também roda todo dia às 06:00, horário do Rio, e sob demanda. Numa máquina do GitHub, roda npm ci e npm run build.',
				'Now in my portfolio. A push to main starts the Deploy workflow, unless only api/** changed. It also runs every day at 6 a.m. Rio time and on demand. On a GitHub machine, it runs npm ci and npm run build.',
			),
			nodes: { repo: 'active', actions: 'active' },
			edges: { push: 'flow' },
			messages: [msg('push', 'push main', 'push main', 0)],
			code: { mine: [1, 5] },
		},
		{
			title: L('O build lê a API que já está no ar', 'The build reads the API that is already live'),
			text: L(
				'O build busca projetos e recomendações publicados na API de produção, e o snapshot do GitHub com o GITHUB_TOKEN do próprio job. Se a API não responde, o build falha e o site no ar fica como está. Dando certo, sai a pasta dist/.',
				'The build fetches published projects and recommendations from the production API, and the GitHub snapshot with the job\'s own GITHUB_TOKEN. If the API does not answer, the build fails and the live site stays as it is. If it works, out comes the dist/ folder.',
			),
			nodes: { repo: 'done', actions: 'active' },
			edges: { push: 'static' },
			tokens: { dist: { at: 'actions' } },
			code: { mine: [3, 4, 5, 7] },
		},
		{
			title: L('Uma chave que só abre a porta do deploy', 'A key that only opens the deploy door'),
			text: L(
				'Dois segredos do repositório, DEPLOY_SSH_KEY e DEPLOY_KNOWN_HOSTS, viram arquivos em ~/.ssh. A chave entra como o usuário deploy, sem sudo. Com StrictHostKeyChecking=yes, o ssh só fala com o servidor cuja impressão digital está no known_hosts.',
				'Two repository secrets, DEPLOY_SSH_KEY and DEPLOY_KNOWN_HOSTS, become files in ~/.ssh. The key logs in as the deploy user, which has no sudo. With StrictHostKeyChecking=yes, ssh only talks to the server whose fingerprint is in known_hosts.',
			),
			nodes: { actions: 'active', nginx: 'active' },
			edges: { push: 'static', rsync: 'flow' },
			tokens: { live: { at: 'nginx' } },
			messages: [msg('rsync', 'ssh deploy@…', 'ssh deploy@…', 0)],
			code: { mine: [14, 16, 17, 19, 20, 21, 22, 31, 32] },
		},
		{
			title: L('rsync troca os arquivos no fim', 'rsync swaps the files at the end'),
			text: L(
				'O rsync copia dist/ para /var/www/portfolio/ e só envia o que mudou. Com --delay-updates, os arquivos novos ficam de lado e entram no final, um rename atrás do outro, em milissegundos; com --delete-delay, os antigos saem por último. Quem visita durante a cópia continua vendo a versão anterior inteira.',
				'rsync copies dist/ into /var/www/portfolio/ and only sends what changed. With --delay-updates the new files wait aside and go in at the end, one rename after another, within milliseconds; with --delete-delay the old ones leave last. Anyone visiting during the copy keeps seeing the whole previous version.',
			),
			nodes: { actions: 'active', nginx: 'active' },
			edges: { push: 'static', rsync: 'flow' },
			labels: { nginx: L('troca no fim do rsync', 'swap at the end of rsync') },
			tokens: { dist: { at: 'nginx', slot: 1 } },
			messages: [msg('rsync', 'rsync -az dist/', 'rsync -az dist/', 0)],
			code: { mine: [24, 25, 26, 28, 30, 32] },
		},
		{
			title: L('O visitante entra pela Cloudflare', 'The visitor comes in through Cloudflare'),
			text: L(
				'O DNS aponta para a Cloudflare, que fala HTTPS com o nginx usando um certificado de origem que só ela reconhece, e o firewall só aceita as faixas dela nas portas 80 e 443. O nginx serve os arquivos de /var/www/portfolio, a mesma pasta que o rsync acabou de atualizar.',
				'DNS points to Cloudflare, which talks HTTPS to nginx with an origin certificate only Cloudflare trusts, and the firewall only lets Cloudflare\'s ranges reach ports 80 and 443. nginx serves the files in /var/www/portfolio, the same folder rsync just updated.',
			),
			nodes: { actions: 'done', nginx: 'active', cloudflare: 'active', visitor: 'active' },
			edges: { push: 'idle', rsync: 'static', get: 'flow', origin: 'flow' },
			labels: { nginx: L('serve o estático', 'serves the static files') },
			tokens: { live: null, dist: { at: 'nginx', slot: 0 } },
			messages: [
				msg('get', 'GET /pt/', 'GET /pt/', 0),
				msg('origin', 'GET /pt/', 'GET /pt/', 1),
				msg('origin', 'index.html', 'index.html', 2, true),
				msg('get', 'index.html', 'index.html', 3, true),
			],
			code: { mine: [32] },
		},
		{
			title: L('/api vai para duas instâncias no Compose', '/api goes to two Compose instances'),
			text: L(
				'Tudo em /api/ vai para duas instâncias do Spring no Docker Compose, api e api-b. O nginx escolhe pelo hash do CF-Connecting-IP e tenta a outra se uma falhar. É por esse caminho que o build do passo 2 lê joaoabreu.dev/api/projects. E o deploy não reinicia nenhuma das duas: só copia dist/.',
				'Everything under /api/ goes to two Spring instances in Docker Compose, api and api-b. nginx picks one by hashing CF-Connecting-IP and tries the other if one fails. This is the path the step 2 build takes to read joaoabreu.dev/api/projects. And the deploy restarts neither of them: it only copies dist/.',
			),
			nodes: { nginx: 'active', cloudflare: 'active', visitor: 'active', apiA: 'active', apiB: 'active' },
			edges: { rsync: 'idle', get: 'flow', origin: 'flow', toA: 'flow', toB: 'static' },
			labels: { nginx: L('hash do CF-Connecting-IP', 'hash of CF-Connecting-IP') },
			messages: [
				msg('get', 'GET /api/projects', 'GET /api/projects', 0),
				msg('origin', 'GET /api/projects', 'GET /api/projects', 1),
				msg('toA', 'proxy_pass', 'proxy_pass', 2),
				msg('origin', '200 JSON', '200 JSON', 3, true),
			],
			code: { mine: [8, 9, 10] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: '.github/workflows/deploy.yml',
			lines: [40, 71],
			lang: 'yaml',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
