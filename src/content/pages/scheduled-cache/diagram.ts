import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: a surf school's "sea conditions" page, fed by an outside marine API with a small free
// quota. The commented-out mar() on top is the naive version (steps 1-2), one API call per page
// view; the rest is a cache refreshed on a schedule, served with an ETag.
const theory = `// naive mar(): every page view calls the sea API
// @GetMapping("/mar")
// String mar() {
//     return Pagina.render(apiDoMar.buscar("praia-do-rosa"), Instant.now());
// }

record Boletim(String html, String etag, Instant horario) {
    static Boletim de(Mar mar, Instant horario) {
        String html = Pagina.render(mar, horario);
        return new Boletim(html, Hash.sha256(html), horario);
    }
}

class CacheDoMar {
    private volatile Boletim atual = Boletim.de(null, null); // "sem dados" until the first fetch

    @Scheduled(initialDelay = 0, fixedDelay = 15 * 60 * 1000)
    void atualizar() {
        try {
            atual = Boletim.de(apiDoMar.buscar("praia-do-rosa"), Instant.now());
        } catch (Exception e) {
            // the API is down: keep the last boletim, which still shows its time
        }
    }

    Boletim atual() { return atual; }
}

@RestController
class PainelDoMar {
    @GetMapping("/mar")
    ResponseEntity<String> mar(@RequestHeader(value = "If-None-Match", required = false) String etag) {
        Boletim boletim = cache.atual();
        if (boletim.etag().equals(etag)) return ResponseEntity.status(304).eTag(boletim.etag()).build();
        return ResponseEntity.ok().eTag(boletim.etag()).body(boletim.html());
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// Both chapters share one layout. Right column: the outside source on top, the cache below it.
// Left column: whoever answers the page, level with the cache, and the visitor under it. The
// naive story arrow goes straight from the page up to the source, above the cache.
const box = (id: string, label: [string, string], sub: [string, string], x: number, y: number, kind: 'client' | 'service' | 'object') => ({
	id,
	label: L(label[0], label[1]),
	sublabel: L(sub[0], sub[1]),
	x,
	y,
	w: 230,
	h: 80,
	kind,
});
const SOURCE = [490, 30] as const;
const CACHE = [490, 210] as const;
const PAGE = [20, 210] as const;
const VISITOR = [20, 390] as const;

const story: Diagram = {
	viewBox: [740, 500],
	nodes: [
		box('aluno', ['Aluno', 'Student'], ['abre a página', 'opens the page'], ...VISITOR, 'client'),
		box('painel', ['PainelDoMar', 'PainelDoMar'], ['GET /mar', 'GET /mar'], ...PAGE, 'service'),
		box('api', ['API do mar', 'Sea API'], ['cota: 100/hora', 'quota: 100/hour'], ...SOURCE, 'service'),
		box('cache', ['CacheDoMar', 'CacheDoMar'], ['boletim das 6h30', '6:30 report'], ...CACHE, 'object'),
	],
	edges: [
		{ id: 'pede', from: 'aluno', to: 'painel' },
		{ id: 'direto', from: 'painel', to: 'api' },
		{ id: 'busca', from: 'cache', to: 'api' },
		{ id: 'le', from: 'painel', to: 'cache' },
	],
	steps: [
		{
			title: L('Cada aluno pergunta ao mar', 'Every student asks the sea'),
			text: L(
				'Uma escola de surfe mostra no site a altura das ondas e o vento da praia, vindos de uma API do mar de fora. A primeira versão chama essa API a cada vez que alguém abre a página.',
				"A surf school's site shows the wave height and wind at the beach, taken from an outside sea API. The first version calls that API every time someone opens the page.",
			),
			nodes: { aluno: 'active', painel: 'active', api: 'active' },
			edges: { pede: 'flow', direto: 'flow' },
			messages: [msg('pede', 'GET /mar', 'GET /mar', 0), msg('direto', 'buscar()', 'buscar()', 1), msg('direto', 'ondas 1,2 m', 'waves 1.2 m', 2, true)],
			code: { theory: [2, 3, 4, 5] },
		},
		{
			title: L('Sábado, 6h: a cota acaba', 'Saturday, 6 a.m.: the quota runs out'),
			text: L(
				'Antes da aula das 7h, duzentos alunos abrem a página. O plano gratuito aceita 100 chamadas por hora, e a API passa a responder 429. Quando ela fica lenta, cada página espera junto; quando cai, a página quebra.',
				'Before the 7 a.m. class, two hundred students open the page. The free plan allows 100 calls an hour, and the API starts answering 429. When it is slow, every page waits with it; when it is down, the page breaks.',
			),
			nodes: { aluno: 'active', painel: 'active', api: 'dim' },
			edges: { pede: 'flow', direto: 'flow' },
			labels: { api: L('429: cota esgotada', '429: quota used up') },
			messages: [msg('direto', 'buscar() nº 101', 'buscar() #101', 0), msg('direto', '429', '429', 1, true)],
			code: { theory: [4] },
		},
		{
			title: L('Um boletim a cada 15 minutos', 'One report every 15 minutes'),
			text: L(
				'Agora só o CacheDoMar fala com a API, num @Scheduled a cada 15 minutos. Ele monta o HTML uma vez, calcula o ETag (o hash desse HTML) e guarda tudo como o boletim atual. O painel só lê o boletim: são 4 chamadas por hora, com 2 ou 200 alunos.',
				'Now only CacheDoMar talks to the API, in a @Scheduled job every 15 minutes. It builds the HTML once, computes the ETag (a hash of that HTML) and keeps it all as the current report. The page only reads the report: 4 calls an hour, whether 2 or 200 students show up.',
			),
			nodes: { aluno: 'active', painel: 'active', api: 'active', cache: 'active' },
			edges: { pede: 'flow', direto: 'idle', busca: 'flow', le: 'flow' },
			labels: { api: L('4 chamadas/hora', '4 calls/hour'), cache: L('boletim 6h45 · "a1"', '6:45 report · "a1"') },
			messages: [
				msg('busca', 'atualizar()', 'atualizar()', 0),
				msg('pede', 'GET /mar', 'GET /mar', 1),
				msg('le', 'atual()', 'atual()', 2),
				msg('pede', '200 · ETag "a1"', '200 · ETag "a1"', 3, true),
			],
			code: { theory: [8, 9, 10, 17, 18, 20, 33, 35] },
		},
		{
			title: L('Nada mudou? 304', 'Nothing changed? 304'),
			text: L(
				'O aluno recarrega a página. O navegador manda o ETag que já tem em If-None-Match. É o mesmo do boletim atual, então o painel responde 304, sem corpo, e o navegador mostra a cópia que já tinha.',
				'The student reloads the page. The browser sends the ETag it already has in If-None-Match. It matches the current report, so the page answers 304 with no body, and the browser shows the copy it already had.',
			),
			nodes: { aluno: 'active', painel: 'active', api: 'done', cache: 'done' },
			edges: { pede: 'flow', direto: 'idle', busca: 'static', le: 'flow' },
			labels: { aluno: L('já tem o "a1"', 'already has "a1"') },
			messages: [
				msg('pede', 'If-None-Match: "a1"', 'If-None-Match: "a1"', 0),
				msg('le', 'atual()', 'atual()', 1),
				msg('pede', '304, sem corpo', '304, no body', 2, true),
			],
			code: { theory: [32, 34] },
		},
		{
			title: L('A API caiu: fica o último boletim', 'The API is down: the last report stays'),
			text: L(
				'Às 7h a API do mar sai do ar. O atualizar() falha, o catch não troca nada, e os alunos continuam vendo o boletim das 6h45, com o horário à vista. É como o relógio-termômetro de uma avenida: ele lê o sensor de tempos em tempos, quem passa só olha o painel, e se o sensor quebra o painel fica com a última leitura.',
				"At 7 a.m. the sea API goes down. atualizar() fails, the catch replaces nothing, and students keep seeing the 6:45 report, with its time in plain sight. It is like the clock-and-thermometer sign on an avenue: it reads its sensor every so often, passers-by only look at the sign, and if the sensor breaks the sign keeps the last reading.",
			),
			nodes: { aluno: 'active', painel: 'active', api: 'dim', cache: 'active' },
			edges: { pede: 'flow', direto: 'idle', busca: 'flow', le: 'flow' },
			labels: { api: L('fora do ar', 'down'), cache: L('ainda o das 6h45', 'still the 6:45 one') },
			messages: [
				msg('busca', 'atualizar()', 'atualizar()', 0),
				msg('busca', 'timeout', 'timeout', 1, true),
				msg('pede', 'GET /mar', 'GET /mar', 2),
				msg('pede', 'boletim 6h45', '6:45 report', 3, true),
			],
			code: { theory: [21, 22, 23] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: ProfileCardCache.java lines 32-51. Relative line = file line - 31: 1 @Scheduled,
// 2-9 refresh() (4 fetch + Snapshot, 5 rerender, 6-7 the catch), 11-12 onPublished (the observer
// page), 14-18 rerender() (16-17 render into a Card with svg and ETag), 20 current().
// The controller (ProfileCardController.java) is outside the snippet; its steps cite it in the text.
const project: Diagram = {
	viewBox: [740, 500],
	nodes: [
		box('github', ['GitHub GraphQL', 'GitHub GraphQL'], ['api.github.com', 'api.github.com'], ...SOURCE, 'service'),
		box('cache', ['ProfileCardCache', 'ProfileCardCache'], ['card sem dados', 'card with no data'], ...CACHE, 'object'),
		box('controller', ['ProfileCardController', 'ProfileCardController'], ['/api/profile-card.svg', '/api/profile-card.svg'], ...PAGE, 'service'),
		box('visitor', ['Navegador', 'Browser'], ['mostra o card', 'shows the card'], ...VISITOR, 'client'),
	],
	edges: [
		{ id: 'fetch', from: 'cache', to: 'github' },
		{ id: 'read', from: 'controller', to: 'cache' },
		{ id: 'get', from: 'visitor', to: 'controller' },
	],
	steps: [
		{
			title: L('A cada 15 minutos, o cache vai ao GitHub', 'Every 15 minutes, the cache goes to GitHub'),
			text: L(
				'Agora no meu portfólio. O ProfileCardCache tem um refresh() com @Scheduled(initialDelay = 0, fixedDelay = 900000): roda assim que a aplicação sobe e de novo 15 minutos depois que a rodada anterior termina. Ele chama o GitHubProfileSource, que faz um POST de uma consulta fixa em api.github.com/graphql.',
				'Now in my portfolio. ProfileCardCache has a refresh() with @Scheduled(initialDelay = 0, fixedDelay = 900000): it runs as soon as the application starts and again 15 minutes after the previous round finishes. It calls GitHubProfileSource, which POSTs a fixed query to api.github.com/graphql.',
			),
			nodes: { cache: 'active', github: 'active' },
			edges: { fetch: 'flow' },
			messages: [msg('fetch', 'POST /graphql', 'POST /graphql', 0)],
			code: { mine: [1, 2, 3, 4] },
		},
		{
			title: L('A resposta vira snapshot e card', 'The answer becomes a snapshot and a card'),
			text: L(
				'O GitHub devolve o total de contribuições do último ano e o repositório público com push mais recente. O cache guarda isso num Snapshot com o horário da busca e chama rerender(), que desenha o SVG e calcula o ETag: o SHA-256 do próprio SVG. No desenho, o ETag aparece encurtado e o horário é ilustrativo: o ETag real é um hash de 64 caracteres.',
				'GitHub returns the contribution total for the last year and the public repository with the most recent push. The cache keeps that in a Snapshot with the time of the fetch and calls rerender(), which draws the SVG and computes the ETag: the SHA-256 of the SVG itself. The drawing shortens the ETag and the time is made up: the real ETag is a 64-character hash.',
			),
			nodes: { cache: 'active', github: 'done' },
			edges: { fetch: 'flow' },
			labels: { cache: L('snapshot 14:00 · "9f2c"', '14:00 snapshot · "9f2c"') },
			messages: [msg('fetch', 'contribuições + repo', 'contributions + repo', 0, true)],
			code: { mine: [4, 5, 14, 15, 16, 17] },
		},
		{
			title: L('O visitante recebe a cópia pronta', 'The visitor gets the ready copy'),
			text: L(
				'Um navegador pede /api/profile-card.svg. O controller lê cache.current() e devolve o SVG com o ETag e Cache-Control: public, max-age=300. Nenhum visitante dispara uma chamada ao GitHub: quem chama é só o agendamento.',
				'A browser asks for /api/profile-card.svg. The controller reads cache.current() and returns the SVG with the ETag and Cache-Control: public, max-age=300. No visitor ever triggers a call to GitHub; only the schedule does.',
			),
			nodes: { cache: 'active', github: 'done', controller: 'active', visitor: 'active' },
			edges: { fetch: 'static', get: 'flow', read: 'flow' },
			labels: { visitor: L('guarda o "9f2c"', 'keeps "9f2c"') },
			messages: [
				msg('get', 'GET .svg', 'GET .svg', 0),
				msg('read', 'current()', 'current()', 1),
				msg('get', '200 · ETag "9f2c"', '200 · ETag "9f2c"', 2, true),
			],
			code: { mine: [20] },
		},
		{
			title: L('Mesmo ETag: 304', 'Same ETag: 304'),
			text: L(
				'Passados os 5 minutos do max-age, o navegador pergunta de novo com If-None-Match: "9f2c". O controller passa o ETag atual para request.checkNotModified() do Spring (ProfileCardController.java:25); como é igual, responde 304 com os mesmos cabeçalhos e sem corpo.',
				'Once the 5-minute max-age is up, the browser asks again with If-None-Match: "9f2c". The controller hands the current ETag to Spring\'s request.checkNotModified() (ProfileCardController.java:25); since they match, it answers 304 with the same headers and no body.',
			),
			nodes: { cache: 'done', github: 'done', controller: 'active', visitor: 'active' },
			edges: { fetch: 'static', get: 'flow', read: 'flow' },
			messages: [
				msg('get', 'If-None-Match: "9f2c"', 'If-None-Match: "9f2c"', 0),
				msg('read', 'current()', 'current()', 1),
				msg('get', '304', '304', 2, true),
			],
			code: { mine: [20] },
		},
		{
			title: L('GitHub fora do ar: fica o último snapshot', 'GitHub is down: the last snapshot stays'),
			text: L(
				'Na rodada seguinte, o fetch() lança uma exceção: timeout de 8 s, status diferente de 200 ou resposta inválida. O catch engole tudo sem log; o snapshot não é trocado e rerender() nem é chamado. O card, o ETag e o horário de 14:00 ficam, então o navegador continua recebendo 304.',
				'On the next round, fetch() throws: an 8-second timeout, a status other than 200 or an invalid answer. The catch swallows it all without a log; the snapshot is not replaced and rerender() is never called. The card, the ETag and the 14:00 time stay, so the browser keeps getting 304.',
			),
			nodes: { cache: 'active', github: 'dim', controller: 'active', visitor: 'active' },
			edges: { fetch: 'flow', get: 'flow', read: 'static' },
			labels: { github: L('fora do ar', 'down'), cache: L('ainda o de 14:00', 'still the 14:00 one') },
			messages: [
				msg('fetch', 'POST /graphql', 'POST /graphql', 0),
				msg('fetch', 'timeout', 'timeout', 1, true),
				msg('get', 'If-None-Match: "9f2c"', 'If-None-Match: "9f2c"', 2),
				msg('get', '304', '304', 3, true),
			],
			code: { mine: [3, 4, 6, 7, 8] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: 'api/src/main/java/dev/joaoabreu/portfolioapi/profile/ProfileCardCache.java',
			lines: [32, 51],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
