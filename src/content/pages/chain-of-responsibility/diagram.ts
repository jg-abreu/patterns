import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: the entrance of a stadium show. The commented-out Portao on top is the naive version
// (steps 1-3), one method with every check in a fixed order; the rest is the chain of Postos.
const theory = `// naive Portao: one method checks everything, in a fixed order
// class Portao {
//     void entrar(Pessoa p) {
//         if (!p.ingresso().valido()) throw new Barrado("ingresso");
//         if (p.bolsa().temGarrafa()) throw new Barrado("garrafa");
//         catraca.liberar(p);
//     }
// }

abstract class Posto {
    private Posto proximo;

    Posto depois(Posto proximo) {
        this.proximo = proximo;
        return proximo;
    }

    protected void passar(Pessoa p) {
        if (proximo != null) proximo.atender(p);
    }

    abstract void atender(Pessoa p);
}

class LeitorDeIngresso extends Posto {
    void atender(Pessoa p) {
        if (!p.ingresso().valido()) { p.barrar("ingresso inválido"); return; }
        passar(p);
    }
}

class Revista extends Posto {
    void atender(Pessoa p) {
        if (p.bolsa().temGarrafa()) { p.barrar("garrafa na bolsa"); return; }
        passar(p);
    }
}

class ConfereMeia extends Posto {
    void atender(Pessoa p) {
        if (p.ingresso().meia() && p.carteirinha() == null) {
            p.barrar("meia sem carteirinha");
            return;
        }
        passar(p);
    }
}

class Catraca extends Posto {
    void atender(Pessoa p) { p.entrar(); }
}

class PortaoB {
    private final Posto inicio = new LeitorDeIngresso();

    PortaoB() {
        inicio.depois(new Revista())
              .depois(new ConfereMeia())
              .depois(new Catraca());
    }

    void entrar(Pessoa p) { inicio.atender(p); }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };
const post = (id: string, name: string, sublabel: { pt: string; en: string }, x: number) => ({
	id,
	label: L(name, name),
	sublabel,
	x,
	y: 440,
	w: 170,
	h: 64,
	kind: 'class' as const,
});

// The queue on the left, the naive Portao on top, the turnstile on the right. From step 4 the
// checks become a row of Postos along the bottom, from the queue to the turnstile.
const story: Diagram = {
	viewBox: [820, 560],
	nodes: [
		{ id: 'fan', label: L('Fila do portão', 'Gate queue'), sublabel: L('Marina', 'Marina'), x: 20, y: 248, w: 150, h: 64, kind: 'client' },
		{ id: 'gate', label: L('Portao', 'Portao'), sublabel: L('entrar(): faz tudo', 'entrar(): does it all'), x: 315, y: 40, w: 190, h: 64, kind: 'class' },
		{ id: 'turnstile', label: L('Catraca', 'Turnstile'), sublabel: L('entrada do show', 'into the show'), x: 650, y: 248, w: 150, h: 64, kind: 'object' },
		post('ticket', 'LeitorDeIngresso', L('ingresso válido?', 'valid ticket?'), 40),
		post('bag', 'Revista', L('garrafa na bolsa?', 'bottle in the bag?'), 280),
		post('half', 'ConfereMeia', L('meia tem carteirinha?', 'half-price has an ID?'), 520),
	],
	edges: [
		{ id: 'arrive', from: 'fan', to: 'gate' },
		{ id: 'release', from: 'gate', to: 'turnstile' },
		{ id: 'toTicket', from: 'fan', to: 'ticket' },
		{ id: 'toBag', from: 'ticket', to: 'bag' },
		{ id: 'toHalf', from: 'bag', to: 'half' },
		{ id: 'toTurnstile', from: 'half', to: 'turnstile' },
	],
	steps: [
		{
			title: L('Portão B, 40 mil pessoas', 'Gate B, 40,000 people'),
			text: L(
				'Noite de show no estádio. Antes da catraca, cada pessoa da fila precisa ter o ingresso lido e a bolsa revistada. A Marina é a próxima, com um ingresso inteiro e uma mochila pequena.',
				'Show night at the stadium. Before the turnstile, everyone in the queue has to get their ticket scanned and their bag searched. Marina is next, with a full-price ticket and a small backpack.',
			),
			nodes: { fan: 'active', gate: 'active' },
			edges: { arrive: 'flow' },
			messages: [msg('arrive', 'Marina', 'Marina', 0)],
			code: { theory: [2, 3] },
		},
		{
			title: L('Um método confere tudo', 'One method checks everything'),
			text: L(
				'O jeito direto é um Portao com um método entrar() que faz as conferências em sequência: lê o ingresso, olha a bolsa e libera a catraca. Para a Marina funciona: as duas passam e ela entra.',
				'The direct way is a Portao with one entrar() method that runs the checks in sequence: it scans the ticket, looks in the bag and releases the turnstile. For Marina it works: both checks pass and she is in.',
			),
			nodes: { fan: 'active', gate: 'active', turnstile: 'done' },
			edges: { arrive: 'flow', release: 'flow' },
			messages: [msg('arrive', 'Marina', 'Marina', 0), msg('release', 'liberar()', 'liberar()', 1)],
			code: { theory: [3, 4, 5, 6] },
		},
		{
			title: L('A meia-entrada e o portão da imprensa', 'Half-price tickets and the press gate'),
			text: L(
				'Na semana do show, a produção avisa: quem comprou meia tem que mostrar a carteirinha. E o portão da imprensa troca o ingresso por credencial, mas faz a mesma revista. As duas mudanças abrem o entrar(), que já funcionava, e a imprensa ganha uma cópia dele com um if trocado.',
				'The week of the show, the organizers announce that anyone with a half-price ticket must show a student ID. And the press gate checks a badge instead of a ticket, but does the same bag search. Both changes reopen entrar(), which already worked, and the press gate gets a copy of it with one if swapped.',
			),
			nodes: { fan: 'active', gate: 'active', turnstile: 'dim' },
			edges: { arrive: 'flow', release: 'static' },
			labels: { gate: L('mais um if… e uma cópia', 'one more if… and a copy') },
			messages: [msg('arrive', 'Pedro (meia)', 'Pedro (half-price)', 0)],
			code: { theory: [3, 4, 5] },
		},
		{
			title: L('Cada conferência vira um posto', 'Each check becomes a post'),
			text: L(
				'Com a Chain of Responsibility, cada conferência é um Posto que só conhece o próximo. Ele confere a sua parte e chama passar(); quem montou a ordem foi o PortaoB. A Marina atravessa os três postos e chega à catraca, que é só o último elo.',
				'With Chain of Responsibility, each check is a Posto that only knows the next one. It checks its own part and calls passar(); the order was set up by PortaoB. Marina goes through the three posts and reaches the turnstile, which is just the last link.',
			),
			nodes: { fan: 'active', gate: 'dim', ticket: 'active', bag: 'active', half: 'active', turnstile: 'done' },
			edges: { arrive: 'static', release: 'static', toTicket: 'flow', toBag: 'flow', toHalf: 'flow', toTurnstile: 'flow' },
			labels: { gate: L('virou a corrente', 'became the chain'), turnstile: L('Marina entrou', 'Marina is in') },
			messages: [
				msg('toTicket', 'Marina', 'Marina', 0),
				msg('toBag', 'passar()', 'passar()', 1),
				msg('toHalf', 'passar()', 'passar()', 2),
				msg('toTurnstile', 'passar()', 'passar()', 3),
			],
			code: { theory: [11, 19, 28, 57, 58, 59] },
		},
		{
			title: L('Um posto corta a corrente', 'One post cuts the chain'),
			text: L(
				'O Pedro passa pelo ingresso e pela revista, mas comprou meia e esqueceu a carteirinha. O ConfereMeia barra e não chama passar(): a catraca nem fica sabendo dele. O portão da imprensa seria outra montagem, com um leitor de credencial e a mesma Revista, sem cópia. É como as peneiras empilhadas de um garimpeiro: cada uma segura o que é grosso demais para ela e deixa o resto cair para a de baixo.',
				"Pedro gets past the ticket scan and the bag search, but he bought half-price and forgot his student ID. ConfereMeia turns him away and does not call passar(): the turnstile never hears about him. The press gate would be another assembly, with a badge reader and the same Revista, nothing copied. It is like a prospector's stacked sieves: each one holds back what is too coarse for it and lets the rest fall to the one below.",
			),
			nodes: { fan: 'active', gate: 'dim', ticket: 'done', bag: 'done', half: 'active', turnstile: 'dim' },
			edges: { arrive: 'static', release: 'static', toTicket: 'flow', toBag: 'flow', toHalf: 'flow', toTurnstile: 'static' },
			labels: {
				fan: L('Pedro · meia', 'Pedro · half-price'),
				half: L('barrou o Pedro', 'turned Pedro away'),
				turnstile: L('ninguém chegou', 'nobody arrived'),
			},
			messages: [msg('toTicket', 'Pedro', 'Pedro', 0), msg('toBag', 'passar()', 'passar()', 1), msg('toHalf', 'passar()', 'passar()', 2)],
			code: { theory: [41, 42, 43] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: JwtAuthenticationFilter.java lines 30-39. Relative line = file line - 29:
// 1-2 the doFilterInternal signature (it receives the FilterChain), 3 reads the Authorization
// header, 4 the Bearer check, 5-7 find the active user and put it in the SecurityContext,
// 9 filterChain.doFilter, outside the if, 10 the closing brace.
// Top row: the student and the JWT filter. Middle row: the entry point, the AuthorizationFilter
// and the controller. Bottom row: the portfolio's AssistantRequestFilter, which cuts the chain.
const project: Diagram = {
	viewBox: [880, 600],
	nodes: [
		{
			id: 'client',
			label: L('Aluno', 'Student'),
			sublabel: L('POST …/enrollments', 'POST …/enrollments'),
			x: 20,
			y: 40,
			w: 200,
			h: 64,
			kind: 'client',
		},
		{
			id: 'jwt',
			label: L('JwtAuthenticationFilter', 'JwtAuthenticationFilter'),
			sublabel: L('addFilterBefore(…)', 'addFilterBefore(…)'),
			x: 320,
			y: 40,
			w: 240,
			h: 64,
			kind: 'class',
		},
		{
			id: 'entry',
			label: L('EntryPoint', 'EntryPoint'),
			sublabel: L('SecurityConfig', 'SecurityConfig'),
			x: 20,
			y: 240,
			w: 200,
			h: 64,
			kind: 'object',
		},
		{
			id: 'authz',
			label: L('AuthorizationFilter', 'AuthorizationFilter'),
			sublabel: L('.authenticated()', '.authenticated()'),
			x: 320,
			y: 240,
			w: 240,
			h: 64,
			kind: 'class',
		},
		{
			id: 'controller',
			label: L('SessionController', 'SessionController'),
			sublabel: L('enroll()', 'enroll()'),
			x: 660,
			y: 240,
			w: 200,
			h: 64,
			kind: 'service',
		},
		{
			id: 'visitor',
			label: L('Visitante', 'Visitor'),
			sublabel: L('portfólio', 'portfolio'),
			x: 20,
			y: 470,
			w: 200,
			h: 64,
			kind: 'client',
		},
		{
			id: 'assistantFilter',
			label: L('AssistantRequestFilter', 'AssistantRequestFilter'),
			sublabel: L('portfólio · corpo até 16 KB', 'portfolio · body up to 16 KB'),
			x: 320,
			y: 470,
			w: 240,
			h: 64,
			kind: 'class',
		},
		{
			id: 'assistantController',
			label: L('AssistantController', 'AssistantController'),
			sublabel: L('portfólio · POST …/messages', 'portfolio · POST …/messages'),
			x: 660,
			y: 470,
			w: 200,
			h: 64,
			kind: 'service',
		},
	],
	edges: [
		{ id: 'request', from: 'client', to: 'jwt' },
		{ id: 'pass', from: 'jwt', to: 'authz' },
		{ id: 'handle', from: 'authz', to: 'controller' },
		{ id: 'deny', from: 'authz', to: 'entry' },
		{ id: 'unauthorized', from: 'entry', to: 'client' },
		{ id: 'ask', from: 'visitor', to: 'assistantFilter' },
		{ id: 'forward', from: 'assistantFilter', to: 'assistantController' },
	],
	steps: [
		{
			title: L('A requisição entra na corrente', 'The request enters the chain'),
			text: L(
				'Agora num sistema de verdade: o meu sistema de monitorias, onde um aluno se inscreve numa sessão. Antes de chegar ao controller, o pedido passa por uma corrente de filtros do Spring Security, e o SecurityConfig põe o meu JwtAuthenticationFilter nela com addFilterBefore.',
				'Now in a real system: my tutoring management system, where a student enrolls in a session. Before reaching the controller, the request goes through a chain of Spring Security filters, and SecurityConfig puts my JwtAuthenticationFilter in it with addFilterBefore.',
			),
			nodes: { client: 'done', jwt: 'active' },
			edges: { request: 'flow' },
			messages: [msg('request', 'POST …/enrollments', 'POST …/enrollments', 0)],
			code: { mine: [1, 2] },
		},
		{
			title: L('O filtro lê o token e autentica', 'The filter reads the token and authenticates'),
			text: L(
				'O filtro lê o cabeçalho Authorization. Se vier um Bearer, o TokenService valida o JWT, o repositório busca o usuário e confere se ele está ativo. Achou? O usuário vai para o SecurityContext, e daqui em diante a requisição está autenticada.',
				'The filter reads the Authorization header. If it holds a Bearer token, TokenService validates the JWT, the repository loads the user and checks that the account is active. Found? The user goes into the SecurityContext, and from here on the request is authenticated.',
			),
			nodes: { client: 'done', jwt: 'active' },
			edges: { request: 'flow' },
			labels: { jwt: L('autenticado: aluno', 'authenticated: student') },
			messages: [msg('request', 'Bearer eyJ…', 'Bearer eyJ…', 0)],
			code: { mine: [3, 4, 5, 6, 7] },
		},
		{
			title: L('doFilter passa adiante', 'doFilter passes it on'),
			text: L(
				'O filtro não decide se o aluno pode se inscrever. Ele fez a parte dele e chama filterChain.doFilter, que entrega a requisição ao próximo da corrente. Mais adiante na corrente está o AuthorizationFilter, que aplica a regra anyRequest().authenticated() do SecurityConfig.',
				'The filter does not decide whether the student may enroll. It did its part and calls filterChain.doFilter, which hands the request to the next link. Further down the chain sits the AuthorizationFilter, which enforces the anyRequest().authenticated() rule from SecurityConfig.',
			),
			nodes: { jwt: 'done', authz: 'active' },
			edges: { request: 'static', pass: 'flow' },
			labels: { authz: L('autenticado? sim', 'authenticated? yes') },
			messages: [msg('pass', 'doFilter()', 'doFilter()', 0)],
			code: { mine: [9] },
		},
		{
			title: L('O controller atende', 'The controller handles it'),
			text: L(
				'Com a autorização ok, a requisição chega ao SessionController. O enroll() recebe o aluno do SecurityContext com @AuthenticationPrincipal e responde 201 Created. A resposta volta pelo mesmo caminho: o doFilter do meu filtro só retorna depois que o resto da corrente terminou.',
				'With authorization granted, the request reaches SessionController. enroll() gets the student from the SecurityContext through @AuthenticationPrincipal and answers 201 Created. The response travels back the same way: my filter\'s doFilter only returns after the rest of the chain is done.',
			),
			nodes: { client: 'done', jwt: 'done', authz: 'done', controller: 'active' },
			edges: { request: 'flow', pass: 'flow', handle: 'flow' },
			messages: [
				msg('handle', 'enroll()', 'enroll()', 0),
				msg('handle', '201', '201', 1, true),
				msg('pass', '201', '201', 2, true),
				msg('request', '201 Created', '201 Created', 3, true),
			],
			code: { mine: [9] },
		},
		{
			title: L('Token inválido: quem barra é outro elo', 'Invalid token: another link says no'),
			text: L(
				'Com um token vencido ou adulterado, o usuário não é encontrado, e o if não põe ninguém no SecurityContext. Mas o filtro não corta a corrente: o doFilter, fora do if, roda do mesmo jeito. Quem barra é o AuthorizationFilter, e o Spring Security chama o entry point do SecurityConfig, que responde 401.',
				'With an expired or tampered token, no user is found, and the if puts no one in the SecurityContext. But the filter does not cut the chain: doFilter, outside the if, runs all the same. The AuthorizationFilter is the one that says no, and Spring Security calls the entry point from SecurityConfig, which answers 401.',
			),
			nodes: { client: 'done', jwt: 'done', authz: 'active', controller: 'dim', entry: 'active' },
			edges: { request: 'flow', pass: 'flow', handle: 'static', deny: 'flow', unauthorized: 'flow' },
			labels: {
				jwt: L('sem autenticação', 'not authenticated'),
				authz: L('autenticado? não', 'authenticated? no'),
				controller: L('nem foi chamado', 'never called'),
			},
			messages: [
				msg('request', 'Bearer (vencido)', 'Bearer (expired)', 0),
				msg('pass', 'doFilter()', 'doFilter()', 1),
				msg('deny', 'negado', 'denied', 2),
				msg('unauthorized', '401', '401', 3),
			],
			code: { mine: [4, 9] },
		},
		{
			title: L('Um filtro que corta a corrente', 'A filter that cuts the chain'),
			text: L(
				'No meu portfólio, o AssistantRequestFilter fica na frente do assistente e decide sozinho. Corpo acima de 16 KB? Responde 413 e dá return antes do chain.doFilter, e o controller nunca vê o pedido. Ali, cortar é o trabalho do filtro. A linha destacada ao lado é do filtro JWT, como contraste: lá o doFilter sempre roda.',
				"In my portfolio, AssistantRequestFilter stands in front of the assistant and decides on its own. Body over 16 KB? It answers 413 and returns before chain.doFilter, so the controller never sees the request. There, cutting the chain is the filter's job. The highlighted line beside it is from the JWT filter, as a contrast: there doFilter always runs.",
			),
			nodes: { client: 'dim', jwt: 'dim', authz: 'dim', controller: 'dim', entry: 'dim', visitor: 'done', assistantFilter: 'active', assistantController: 'dim' },
			edges: { request: 'static', pass: 'static', handle: 'static', deny: 'static', unauthorized: 'static', ask: 'flow', forward: 'static' },
			labels: {
				assistantFilter: L('portfólio · 413, sem doFilter', 'portfolio · 413, no doFilter'),
				assistantController: L('portfólio · não chamado', 'portfolio · never called'),
			},
			messages: [msg('ask', 'corpo de 32 KB', '32 KB body', 0), msg('ask', '413', '413', 1, true)],
			code: { mine: [9] },
		},
	],
	code: {
		mine: {
			repo: 'tutoring-management-system',
			commit: '3741dafc97d4d08a3414ac9a6a94ebd6c26bf95d',
			path: 'src/main/java/com/joaoguilherme/tutoringmanagementsystem/config/JwtAuthenticationFilter.java',
			lines: [30, 39],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
