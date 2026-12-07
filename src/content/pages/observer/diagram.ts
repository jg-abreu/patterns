import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: an online shop, where a Pedido (order) is paid and other parts of the shop react. The
// commented-out pagar() on top is the naive version (step 2); the rest is the Observer.
const theory = `// Sem o padrão: pagar() chama cada reação.
// void pagar() {
//     status = "pago";
//     email.enviarConfirmacao(this);
//     estoque.baixarItens(this);
//     notaFiscal.emitir(this);
// }

interface Observador {
    void pedidoPago(Pedido pedido);
}

class Pedido {
    private final List<Observador> observadores = new ArrayList<>();
    private String status = "aberto";

    void inscrever(Observador o) { observadores.add(o); }

    void pagar() {
        status = "pago";
        notificar();
    }

    private void notificar() {
        for (Observador o : observadores) o.pedidoPago(this);
    }
}

class Email implements Observador {
    public void pedidoPago(Pedido p) { enviarConfirmacao(p); }
}

class Estoque implements Observador {
    public void pedidoPago(Pedido p) { baixarItens(p); }
}

class NotaFiscal implements Observador {
    public void pedidoPago(Pedido p) { emitir(p); }
}

class Fidelidade implements Observador {
    public void pedidoPago(Pedido p) { somarPontos(p); }
}

class Loja {
    void montar(Pedido pedido) {
        pedido.inscrever(new Email());
        pedido.inscrever(new Estoque());
        pedido.inscrever(new NotaFiscal());
        pedido.inscrever(new Fidelidade());
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const cls = (id: string, name: string, sublabel: { pt: string; en: string }, y: number) => ({
	id,
	label: L(name, name),
	sublabel,
	x: 410,
	y,
	w: 200,
	h: 64,
	kind: 'class' as const,
});
const call = (edge: string, pt: string, en = pt, wave = 0) => ({ edge, label: L(pt, en), wave });
const subscribe = (edge: string, wave: number) => ({ edge, label: L('inscrever', 'inscrever'), reverse: true, wave });

// Pedido on the left; the classes that react to it in a column on the right. The calls fan out
// from Pedido's right side, so the pills of one wave leave from different points.
const story: Diagram = {
	viewBox: [640, 440],
	nodes: [
		{
			id: 'order',
			label: L('Pedido', 'Pedido'),
			sublabel: L('status: aberto', 'status: open'),
			x: 30,
			y: 158,
			w: 200,
			h: 120,
			kind: 'class',
		},
		cls('email', 'Email', L('confirmação', 'confirmation'), 30),
		cls('stock', 'Estoque', L('baixa os itens', 'takes items out'), 134),
		cls('invoice', 'NotaFiscal', L('emite a nota', 'issues the invoice'), 238),
		cls('loyalty', 'Fidelidade', L('quer entrar', 'wants in'), 342),
	],
	edges: [
		{ id: 'callEmail', from: 'order', to: 'email' },
		{ id: 'callStock', from: 'order', to: 'stock' },
		{ id: 'callInvoice', from: 'order', to: 'invoice' },
		{ id: 'callLoyalty', from: 'order', to: 'loyalty' },
	],
	steps: [
		{
			title: L('O pedido foi pago', 'The order is paid'),
			text: L(
				'Numa loja online, o cliente paga e o Pedido muda para pago. Três partes da loja precisam saber disso: o e-mail de confirmação, a baixa no estoque e a nota fiscal.',
				'In an online shop, the customer pays and the Pedido (order) switches to paid. Three parts of the shop need to know: the confirmation email, the stock and the invoice.',
			),
			nodes: { order: 'active', email: 'dim', stock: 'dim', invoice: 'dim' },
			labels: { order: L('status: pago', 'status: paid') },
			code: { theory: [19, 20] },
		},
		{
			title: L('O jeito direto', 'The direct way'),
			text: L(
				'A primeira ideia é o pagar() chamar cada um, um depois do outro. Funciona, mas agora o Pedido conhece as três classes e o método de cada uma.',
				'The first idea is for pagar() to call each one in turn. It works, but now Pedido knows all three classes and the method of each one.',
			),
			nodes: { order: 'active', email: 'done', stock: 'done', invoice: 'done' },
			edges: { callEmail: 'flow', callStock: 'flow', callInvoice: 'flow' },
			labels: { order: L('chama os 3', 'calls all 3') },
			messages: [
				call('callEmail', 'enviarConfirmacao()', 'enviarConfirmacao()', 0),
				call('callStock', 'baixarItens()', 'baixarItens()', 1),
				call('callInvoice', 'emitir()', 'emitir()', 2),
			],
			code: { theory: [2, 3, 4, 5, 6, 7] },
		},
		{
			title: L('Toda reação nova mexe no Pedido', 'Every new reaction edits Pedido'),
			text: L(
				'Agora a loja quer dar pontos de fidelidade a cada compra. Alguém vai ter que abrir o Pedido e pôr mais uma chamada em pagar(). Cada reação nova mexe numa classe que já funcionava.',
				'Now the shop wants to give loyalty points on every purchase. Someone has to open Pedido and add one more call to pagar(). Every new reaction means editing a class that already worked.',
			),
			nodes: { order: 'active', loyalty: 'dim' },
			edges: { callEmail: 'static', callStock: 'static', callInvoice: 'static' },
			labels: { order: L('depende de 3 classes', 'depends on 3 classes') },
			code: { theory: [4, 5, 6] },
		},
		{
			title: L('O Pedido só avisa', 'Pedido just announces it'),
			text: L(
				'Com o Observer, cada interessado se inscreve no Pedido como um Observador. Quando o pedido é pago, ele percorre a lista e chama pedidoPago() em todos, sem saber quem são.',
				'With Observer, each interested class subscribes to Pedido as an Observador. When the order is paid, it walks the list and calls pedidoPago() on each one, without knowing who they are.',
			),
			nodes: { order: 'active', email: 'done', stock: 'done', invoice: 'done', loyalty: 'dim' },
			edges: { callEmail: 'flow', callStock: 'flow', callInvoice: 'flow' },
			labels: { order: L('só conhece Observador', 'only knows Observador') },
			messages: [
				subscribe('callEmail', 0),
				subscribe('callStock', 0),
				subscribe('callInvoice', 0),
				call('callEmail', 'pedidoPago()', 'pedidoPago()', 1),
				call('callStock', 'pedidoPago()', 'pedidoPago()', 1),
				call('callInvoice', 'pedidoPago()', 'pedidoPago()', 1),
			],
			code: { theory: [10, 17, 25, 47, 48, 49] },
		},
		{
			title: L('A fidelidade entra sem mexer no Pedido', 'Loyalty joins without touching Pedido'),
			text: L(
				'Fidelidade implementa Observador e se inscreve na montagem da loja. O Pedido não muda uma linha. É como o sino da cozinha de um restaurante: o cozinheiro toca quando o prato fica pronto, e garçom e caixa reagem sem que ele vá atrás de cada um.',
				'Fidelidade implements Observador and subscribes when the shop is wired up. Pedido does not change a line. It is like the bell in a restaurant kitchen: the cook rings it when a dish is ready, and the waiter and the cashier react without the cook going after each of them.',
			),
			nodes: { order: 'active', email: 'done', stock: 'done', invoice: 'done', loyalty: 'done' },
			edges: { callEmail: 'flow', callStock: 'flow', callInvoice: 'flow', callLoyalty: 'flow' },
			labels: { loyalty: L('soma pontos', 'adds points') },
			messages: [
				subscribe('callLoyalty', 0),
				call('callEmail', 'pedidoPago()', 'pedidoPago()', 1),
				call('callStock', 'pedidoPago()', 'pedidoPago()', 1),
				call('callInvoice', 'pedidoPago()', 'pedidoPago()', 1),
				call('callLoyalty', 'pedidoPago()', 'pedidoPago()', 1),
			],
			code: { theory: [41, 42, 43, 50] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: ProfileCardCache.java lines 32-49 (refresh, onPublished, rerender). Relative line = file line - 31:
// 1-9 refresh() (@Scheduled on 1), 11-12 onPublished (@TransactionalEventListener on 11), 14-18 rerender().
const project: Diagram = {
	viewBox: [600, 400],
	nodes: [
		{
			id: 'service',
			label: { pt: 'ProfileCardSettingsService', en: 'ProfileCardSettingsService' },
			sublabel: { pt: 'rascunho', en: 'draft' },
			x: 20,
			y: 30,
			w: 250,
			h: 64,
			kind: 'service',
		},
		{
			id: 'events',
			label: { pt: 'Spring events', en: 'Spring events' },
			sublabel: { pt: 'canal', en: 'channel' },
			x: 350,
			y: 30,
			w: 230,
			h: 64,
			kind: 'queue',
		},
		{
			id: 'cache',
			label: { pt: 'ProfileCardCache', en: 'ProfileCardCache' },
			sublabel: { pt: 'card v1', en: 'card v1' },
			x: 350,
			y: 168,
			w: 230,
			h: 64,
			kind: 'object',
		},
		{
			id: 'visitor',
			label: { pt: 'Visitante', en: 'Visitor' },
			sublabel: { pt: 'vê o card v1', en: 'sees card v1' },
			x: 40,
			y: 306,
			w: 230,
			h: 64,
			kind: 'client',
		},
	],
	edges: [
		{ id: 'publish', from: 'service', to: 'events', label: { pt: 'Published', en: 'Published' } },
		{ id: 'deliver', from: 'events', to: 'cache', label: { pt: 'onPublished', en: 'onPublished' } },
		{ id: 'serve', from: 'cache', to: 'visitor', label: { pt: 'card SVG', en: 'SVG card' } },
		{ id: 'read', from: 'cache', to: 'service', label: { pt: 'lê as configurações', en: 'reads settings' } },
	],
	steps: [
		{
			title: { pt: 'O cache serve o card v1', en: 'The cache serves card v1' },
			text: {
				pt: 'Agora o mesmo padrão num sistema de verdade. No meu portfólio, o ProfileCardCache guarda o card de perfil já renderizado em SVG, e todo visitante recebe essa cópia. Ele também é o observador: o Spring o registra como ouvinte do evento Published. Enquanto isso, o @Scheduled refaz o card a cada 15 minutos, com dados novos do GitHub.',
				en: 'Now the same pattern in a real system. In my portfolio, ProfileCardCache keeps the profile card already rendered as SVG, and every visitor gets that copy. It is also the observer: Spring registers it as a listener for the Published event. Meanwhile, a @Scheduled job rebuilds the card every 15 minutes with fresh GitHub data.',
			},
			nodes: { cache: 'active' },
			edges: { serve: 'flow' },
			code: { mine: [1, 2, 4, 5] },
		},
		{
			title: { pt: 'Eu publico novas configurações', en: 'I publish new settings' },
			text: {
				pt: 'No admin, eu clico em publicar. O publish() roda numa transação: copia o rascunho para as configurações publicadas e salva no banco. O cache continua com o card v1, porque ninguém avisou nada a ele.',
				en: 'In the admin panel I hit publish. publish() runs in a transaction that copies the draft into the published settings and saves them. The cache still holds card v1, because nobody has told it anything yet.',
			},
			nodes: { service: 'active' },
			edges: { serve: 'static' },
			labels: { service: { pt: 'publicado', en: 'published' } },
			code: {},
		},
		{
			title: { pt: 'O service anuncia o evento', en: 'The service announces an event' },
			text: {
				pt: 'Ainda dentro da transação, publish() chama events.publishEvent(new Published()). O evento é um record vazio, e o service não sabe quem vai ouvir: ele nunca referencia o cache.',
				en: 'Still inside the transaction, publish() calls events.publishEvent(new Published()). The event is an empty record, and the service has no idea who is listening. It never references the cache.',
			},
			nodes: { service: 'done', events: 'active' },
			edges: { publish: 'flow', serve: 'static' },
			messages: [{ edge: 'publish', label: { pt: 'Published', en: 'Published' } }],
			code: {},
		},
		{
			title: { pt: 'O Spring entrega depois do commit', en: 'Spring delivers it after the commit' },
			text: {
				pt: 'O @TransactionalEventListener segura o evento até a transação fazer commit e só então chama onPublished. Se o publish tivesse dado rollback, o cache nem ficaria sabendo.',
				en: '@TransactionalEventListener holds the event until the transaction commits, and only then calls onPublished. If the publish had rolled back, the cache would never hear about it.',
			},
			nodes: { service: 'done', events: 'done', cache: 'active' },
			edges: { publish: 'static', deliver: 'flow', serve: 'static' },
			messages: [{ edge: 'deliver', label: { pt: 'onPublished', en: 'onPublished' } }],
			code: { mine: [11, 12] },
		},
		{
			title: { pt: 'O cache gera o card v2', en: 'The cache renders card v2' },
			text: {
				pt: 'onPublished só chama rerender(), que lê as configurações publicadas e renderiza o card de novo com os dados do GitHub que já estavam em memória. O próximo visitante recebe o card v2, sem esperar os 15 minutos.',
				en: 'onPublished just calls rerender(), which reads the published settings and renders the card again from the GitHub data already in memory. The next visitor gets card v2 without waiting for the 15-minute refresh.',
			},
			nodes: { service: 'done', events: 'done', cache: 'done', visitor: 'active' },
			edges: { publish: 'static', deliver: 'static', read: 'flow', serve: 'flow' },
			// The read edge is drawn from the cache to the service (the cache is the caller), so the
			// settings.get() pill goes cache -> service without `reverse`; the card leaves after it.
			messages: [
				{ edge: 'read', label: { pt: 'settings.get()', en: 'settings.get()' }, wave: 0 },
				{ edge: 'serve', label: { pt: 'card v2', en: 'card v2' }, wave: 1 },
			],
			labels: {
				cache: { pt: 'card v2', en: 'card v2' },
				visitor: { pt: 'vê o card v2', en: 'sees card v2' },
			},
			code: { mine: [12, 14, 16, 17] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: 'api/src/main/java/dev/joaoabreu/portfolioapi/profile/ProfileCardCache.java',
			lines: [32, 49],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
