import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: the one printer of a university library, shared by every student. The commented-out
// imprimir() on top is the naive quota (steps 2-3); the rest is a fixed-window rate limiter.
const theory = `// naive imprimir(): a quota that never resets
// Map<String, Integer> usados = new HashMap<>();
// void imprimir(String aluno, Arquivo arquivo) {
//     int n = usados.getOrDefault(aluno, 0);
//     if (n >= 5) throw new CotaEsgotada(aluno);
//     usados.put(aluno, n + 1);
//     fila.add(arquivo);
// }

class LimitadorJanelaFixa {
    private final int limite;
    private final long janelaMillis;
    private final Map<String, Integer> usados = new HashMap<>();
    private long janelaAtual = -1;

    LimitadorJanelaFixa(int limite, Duration janela) {
        this.limite = limite;
        this.janelaMillis = janela.toMillis();
    }

    synchronized boolean permitir(String cliente, long agora) {
        long janela = agora / janelaMillis;
        if (janela != janelaAtual) {
            janelaAtual = janela;
            usados.clear();
        }
        int n = usados.getOrDefault(cliente, 0);
        if (n >= limite) return false;
        usados.put(cliente, n + 1);
        return true;
    }
}

class Impressora {
    private final Queue<Arquivo> fila = new ArrayDeque<>();
    private final LimitadorJanelaFixa cota =
            new LimitadorJanelaFixa(5, Duration.ofHours(1));

    void imprimir(String aluno, Arquivo arquivo) {
        if (!cota.permitir(aluno, System.currentTimeMillis()))
            throw new CotaEsgotada(aluno);
        fila.add(arquivo);
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// Ana top left, Bruno bottom left, the printer in the middle and the quota (from step 4) top right.
const story: Diagram = {
	viewBox: [640, 440],
	nodes: [
		{ id: 'ana', label: L('Ana', 'Ana'), sublabel: L('slides do semestre', 'a term of slides'), x: 30, y: 60, w: 180, h: 64, kind: 'client' },
		{ id: 'bruno', label: L('Bruno', 'Bruno'), sublabel: L('uma página', 'one page'), x: 30, y: 316, w: 180, h: 64, kind: 'client' },
		{ id: 'printer', label: L('Impressora', 'Impressora'), sublabel: L('fila: 0', 'queue: 0'), x: 250, y: 188, w: 170, h: 64, kind: 'class' },
		{
			id: 'limiter',
			label: L('LimitadorJanelaFixa', 'LimitadorJanelaFixa'),
			sublabel: L('10h · Ana 0 · Bruno 0', '10am · Ana 0 · Bruno 0'),
			x: 420,
			y: 40,
			w: 200,
			h: 72,
			kind: 'class',
		},
	],
	edges: [
		{ id: 'anaPrint', from: 'ana', to: 'printer' },
		{ id: 'brunoPrint', from: 'bruno', to: 'printer' },
		{ id: 'ask', from: 'printer', to: 'limiter' },
	],
	steps: [
		{
			title: L('Uma impressora para a biblioteca inteira', 'One printer for the whole library'),
			text: L(
				'Na biblioteca da faculdade, todo mundo imprime na mesma máquina. A Ana manda os slides do semestre, um arquivo atrás do outro, e o Bruno, que só queria uma página, fica esperando no fim da fila.',
				'At the university library, everyone prints on the same machine. Ana sends a whole term of slides, one file after another, and Bruno, who only wanted one page, waits at the back of the queue.',
			),
			nodes: { ana: 'active', printer: 'active', bruno: 'dim' },
			edges: { anaPrint: 'flow', brunoPrint: 'static' },
			labels: { printer: L('fila: 9', 'queue: 9') },
			messages: [
				msg('anaPrint', 'arquivo', 'file', 0),
				msg('anaPrint', 'arquivo', 'file', 1),
				msg('brunoPrint', 'arquivo', 'file', 1),
				msg('anaPrint', 'arquivo', 'file', 2),
				msg('anaPrint', 'arquivo', 'file', 3),
			],
			code: { theory: [35, 42] },
		},
		{
			title: L('Uma cota por aluno', 'A quota per student'),
			text: L(
				'A primeira ideia é contar quanto cada aluno já imprimiu e recusar a partir do quinto arquivo. A Ana para no limite e o Bruno finalmente passa.',
				'The first idea is to count what each student has printed and refuse anything past the fifth file. Ana stops at the limit and Bruno finally gets through.',
			),
			nodes: { ana: 'active', printer: 'active', bruno: 'done' },
			edges: { anaPrint: 'flow', brunoPrint: 'flow' },
			labels: { printer: L('Ana 5 · Bruno 1', 'Ana 5 · Bruno 1') },
			messages: [
				msg('anaPrint', 'arquivo', 'file', 0),
				msg('brunoPrint', 'arquivo', 'file', 0),
				msg('anaPrint', 'CotaEsgotada', 'CotaEsgotada', 1, true),
			],
			code: { theory: [2, 3, 4, 5, 6, 7] },
		},
		{
			title: L('A cota nunca volta', 'The quota never comes back'),
			text: L(
				'No dia seguinte, a Ana volta para imprimir um trabalho e o contador ainda marca 5. Nada no código olha para o relógio: na quarta-feira o Bruno também esgotou, e ninguém imprime até o fim do semestre.',
				'The next day Ana comes back to print an assignment and the counter still says 5. Nothing in the code looks at the clock: by Wednesday Bruno has run out too, and nobody prints until the end of term.',
			),
			nodes: { ana: 'active', printer: 'active', bruno: 'dim' },
			edges: { anaPrint: 'flow', brunoPrint: 'static' },
			labels: { printer: L('Ana 5 · Bruno 5', 'Ana 5 · Bruno 5') },
			messages: [msg('anaPrint', 'arquivo', 'file', 0), msg('anaPrint', 'CotaEsgotada', 'CotaEsgotada', 1, true)],
			code: { theory: [4, 5, 6] },
		},
		{
			title: L('A cota vale por hora', 'The quota is per hour'),
			text: L(
				'Com um limitador de janela fixa, o tempo é dividido em janelas de uma hora, e a contagem vale só para a janela atual. A Impressora pergunta antes de pôr na fila: às 10h a Ana já usou os 5 dela e ouve um não.',
				'With a fixed-window limiter, time is cut into one-hour windows and the count only holds for the current one. Impressora asks before queueing: at 10am Ana has already used her 5 and gets a no.',
			),
			nodes: { ana: 'active', printer: 'active', limiter: 'active', bruno: 'done' },
			edges: { anaPrint: 'flow', ask: 'flow', brunoPrint: 'static' },
			labels: {
				printer: L('pergunta à cota', 'asks the quota'),
				limiter: L('10h · Ana 5 · Bruno 1', '10am · Ana 5 · Bruno 1'),
			},
			messages: [
				msg('anaPrint', 'arquivo', 'file', 0),
				msg('ask', 'permitir(Ana)', 'permitir(Ana)', 1),
				msg('ask', 'false', 'false', 2, true),
				msg('anaPrint', 'CotaEsgotada', 'CotaEsgotada', 3, true),
			],
			code: { theory: [21, 27, 28, 29, 40, 41] },
		},
		{
			title: L('Às 11h a contagem zera', 'At 11am the count resets'),
			text: L(
				'O primeiro pedido depois das 11h cai numa janela nova, e o limitador limpa as contagens antes de responder. A Ana imprime de novo. É como a planilha da lavanderia de um prédio, com duas lavagens por apartamento: à meia-noite o zelador troca a folha, não importa quem usou o quê.',
				'The first request after 11am lands in a new window, and the limiter clears the counts before answering. Ana prints again. It is like the laundry-room sheet in an apartment building, two washes per flat: at midnight the caretaker puts up a fresh sheet, whoever used what.',
			),
			nodes: { ana: 'active', printer: 'active', limiter: 'active', bruno: 'done' },
			edges: { anaPrint: 'flow', ask: 'flow', brunoPrint: 'static' },
			labels: {
				printer: L('fila: 1', 'queue: 1'),
				limiter: L('11h · Ana 1 · Bruno 0', '11am · Ana 1 · Bruno 0'),
			},
			messages: [
				msg('anaPrint', 'arquivo', 'file', 0),
				msg('ask', 'permitir(Ana)', 'permitir(Ana)', 1),
				msg('ask', 'true', 'true', 2, true),
			],
			code: { theory: [22, 23, 24, 25, 26] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

const client = (id: string, letter: string, y: number) => ({
	id,
	label: L(`Cliente ${letter}`, `Client ${letter}`),
	sublabel: L('0 de 3', '0 of 3'),
	x: 20,
	y,
	w: 150,
	h: 64,
	kind: 'client' as const,
});
const count = (n: number) => L(`${n} de 3`, `${n} of 3`);
const counters = (window: number, total: number) => L(`janela ${window} · total ${total}`, `window ${window} · total ${total}`);

// Mine: AssistantRateLimiter.java lines 28-44, the whole acquire(). Relative line = file line - 27:
// 1 signature, 2-4 window number, 5-9 new window resets, 10 client's count, 11-13 the three limits
// (11 global or per client, 12 maxClients) and Retry-After, 14-16 accept, 17 closing brace.
// The clients on the left, AssistantRequestFilter in the middle, the limiter above and the
// service below on the right. A 429 travels back on the client's own edge with `reverse`.
const project: Diagram = {
	viewBox: [720, 480],
	nodes: [
		client('clientA', 'A', 40),
		client('clientB', 'B', 208),
		client('clientC', 'C', 376),
		{
			id: 'filter',
			label: L('AssistantRequestFilter', 'AssistantRequestFilter'),
			sublabel: L('POST /assistant', 'POST /assistant'),
			x: 220,
			y: 208,
			w: 230,
			h: 64,
			kind: 'service',
		},
		{
			id: 'limiter',
			label: L('AssistantRateLimiter', 'AssistantRateLimiter'),
			sublabel: counters(1, 0),
			x: 490,
			y: 50,
			w: 210,
			h: 72,
			kind: 'object',
		},
		{
			id: 'service',
			label: L('AssistantService', 'AssistantService'),
			sublabel: L('chama o modelo', 'calls the model'),
			x: 490,
			y: 360,
			w: 210,
			h: 64,
			kind: 'service',
		},
	],
	edges: [
		{ id: 'reqA', from: 'clientA', to: 'filter' },
		{ id: 'reqB', from: 'clientB', to: 'filter' },
		{ id: 'reqC', from: 'clientC', to: 'filter' },
		{ id: 'acquire', from: 'filter', to: 'limiter' },
		{ id: 'pass', from: 'filter', to: 'service' },
	],
	steps: [
		{
			title: L('O pedido de A passa', "A's request gets through"),
			text: L(
				'Agora num sistema de verdade: o assistente do meu portfólio, que chama um modelo de IA pago. Antes de qualquer coisa, o AssistantRequestFilter pede licença ao AssistantRateLimiter com o endereço do cliente. Para caber no desenho, o limite aqui é de 3 pedidos por cliente, 5 no total e 2 clientes por janela.',
				'Now in a real system: the assistant in my portfolio, which calls a paid AI model. Before anything else, AssistantRequestFilter asks AssistantRateLimiter for permission, keyed by the client address. To fit the drawing, the limits here are 3 requests per client, 5 in total and 2 clients per window.',
			),
			nodes: { clientA: 'active', filter: 'active', limiter: 'active', service: 'done' },
			edges: { reqA: 'flow', acquire: 'flow', pass: 'flow' },
			labels: { clientA: count(1), limiter: counters(1, 1) },
			messages: [
				msg('reqA', 'POST', 'POST', 0),
				msg('acquire', 'acquire(A)', 'acquire(A)', 1),
				msg('acquire', '0', '0', 2, true),
				msg('pass', 'doFilter', 'doFilter', 3),
			],
			code: { mine: [1, 10, 14, 15, 16] },
		},
		{
			title: L('A chega ao limite e recebe 429', 'A hits its limit and gets a 429'),
			text: L(
				'O segundo e o terceiro pedidos de A também passam. No quarto, a contagem dele já é 3: acquire devolve os segundos que faltam para a janela virar, e o filtro responde 429 com Retry-After. O AssistantService nem fica sabendo.',
				"A's second and third requests get through too. On the fourth, its count is already 3: acquire returns the seconds left until the window turns, and the filter answers 429 with Retry-After. AssistantService never hears about it.",
			),
			nodes: { clientA: 'active', filter: 'active', limiter: 'active', service: 'dim' },
			edges: { reqA: 'flow', acquire: 'flow', pass: 'static' },
			labels: { clientA: count(3), limiter: counters(1, 3) },
			messages: [
				msg('reqA', 'POST', 'POST', 0),
				msg('acquire', 'acquire(A)', 'acquire(A)', 1),
				msg('acquire', '38', '38', 2, true),
				msg('reqA', '429 · Retry-After: 38', '429 · Retry-After: 38', 3, true),
			],
			code: { mine: [10, 11, 13] },
		},
		{
			title: L('B ainda passa', 'B still gets through'),
			text: L(
				'O limite é por cliente, então B tem o saldo dele inteiro. Ele manda dois pedidos, os dois passam, e o total da janela chega a 5.',
				"The limit is per client, so B has its whole allowance. It sends two requests, both get through, and the window's total reaches 5.",
			),
			nodes: { clientA: 'dim', clientB: 'active', filter: 'active', limiter: 'active', service: 'done' },
			edges: { reqA: 'static', reqB: 'flow', acquire: 'flow', pass: 'flow' },
			labels: { clientB: count(2), limiter: counters(1, 5) },
			messages: [
				msg('reqB', 'POST', 'POST', 0),
				msg('acquire', 'acquire(B)', 'acquire(B)', 1),
				msg('acquire', '0', '0', 2, true),
				msg('pass', 'doFilter', 'doFilter', 3),
			],
			code: { mine: [10, 14, 15, 16] },
		},
		{
			title: L('O limite global fecha a porta para B', 'The global limit shuts B out'),
			text: L(
				'B ainda tem 1 pedido de saldo, mas o total da janela bateu 5. O primeiro teste olha o total antes do cliente, e B também recebe 429. É o que protege a conta do modelo quando muitos clientes diferentes chegam juntos.',
				"B still has 1 request left, but the window's total has hit 5. The first check looks at the total before the client, so B gets a 429 too. This is what protects the model bill when many different clients show up at once.",
			),
			nodes: { clientA: 'dim', clientB: 'active', filter: 'active', limiter: 'active', service: 'dim' },
			edges: { reqA: 'static', reqB: 'flow', acquire: 'flow', pass: 'static' },
			labels: { limiter: counters(1, 5) },
			messages: [
				msg('reqB', 'POST', 'POST', 0),
				msg('acquire', 'acquire(B)', 'acquire(B)', 1),
				msg('acquire', '21', '21', 2, true),
				msg('reqB', '429 · Retry-After: 21', '429 · Retry-After: 21', 3, true),
			],
			code: { mine: [11, 13] },
		},
		{
			title: L('A janela vira e tudo zera', 'The window turns and everything resets'),
			text: L(
				'Não existe tarefa agendada para zerar nada. O primeiro pedido da janela nova calcula um número de janela diferente de currentWindow, e o limitador zera o total e esquece os clientes antes de contar. A passa de novo.',
				'There is no scheduled job resetting anything. The first request of the new window computes a window number different from currentWindow, and the limiter zeroes the total and forgets every client before counting. A gets through again.',
			),
			nodes: { clientA: 'active', clientB: 'dim', filter: 'active', limiter: 'active', service: 'done' },
			edges: { reqA: 'flow', reqB: 'static', acquire: 'flow', pass: 'flow' },
			labels: { clientA: count(1), clientB: count(0), limiter: counters(2, 1) },
			messages: [
				msg('reqA', 'POST', 'POST', 0),
				msg('acquire', 'acquire(A)', 'acquire(A)', 1),
				msg('acquire', '0', '0', 2, true),
				msg('pass', 'doFilter', 'doFilter', 3),
			],
			code: { mine: [2, 3, 4, 5, 6, 7, 8, 9] },
		},
		{
			title: L('Um cliente novo além do teto', 'One new client past the cap'),
			text: L(
				'B volta e passa: agora o mapa tem 2 clientes, o teto de maxClients. Então chega C, com o saldo todo e o total em 2 de 5, e mesmo assim recebe 429. O teto limita a memória do mapa, que de outro jeito cresceria com cada endereço novo.',
				'B comes back and gets through: the map now holds 2 clients, the maxClients cap. Then C arrives with its full allowance and the total at 2 of 5, and still gets a 429. The cap bounds the map in memory, which would otherwise grow with every new address.',
			),
			nodes: { clientA: 'done', clientB: 'done', clientC: 'active', filter: 'active', limiter: 'active', service: 'done' },
			edges: { reqA: 'static', reqB: 'flow', reqC: 'flow', acquire: 'flow', pass: 'flow' },
			labels: { clientB: count(1), limiter: counters(2, 2) },
			messages: [
				msg('reqB', 'POST', 'POST', 0),
				msg('reqC', 'POST', 'POST', 0),
				msg('acquire', 'acquire(B)', 'acquire(B)', 1),
				msg('acquire', '0', '0', 2, true),
				msg('acquire', 'acquire(C)', 'acquire(C)', 3),
				msg('pass', 'doFilter', 'doFilter', 3),
				msg('acquire', '47', '47', 4, true),
				msg('reqC', '429 · Retry-After: 47', '429 · Retry-After: 47', 5, true),
			],
			code: { mine: [12, 13, 14, 15, 16] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: 'api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantRateLimiter.java',
			lines: [28, 44],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
