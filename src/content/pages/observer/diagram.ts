import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Theory: the textbook Observer, with the Pedido / Email / Estoque / NotaFiscal example.
const theory = `interface Observador {
    void atualizar(Pedido pedido);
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
        for (Observador o : observadores) o.atualizar(this);
    }
}

class Email implements Observador {
    public void atualizar(Pedido p) { enviarConfirmacao(p); }
}

class Estoque implements Observador {
    public void atualizar(Pedido p) { baixarItens(p); }
}

class NotaFiscal implements Observador {
    public void atualizar(Pedido p) { emitir(p); }
}
`;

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
				pt: 'No meu portfólio, o ProfileCardCache guarda o card de perfil já renderizado em SVG, e todo visitante recebe essa cópia. Ele também é o observador: o Spring o registra como ouvinte do evento Published. Enquanto isso, o @Scheduled refaz o card a cada 15 minutos, com dados novos do GitHub.',
				en: 'In my portfolio, ProfileCardCache keeps the profile card already rendered as SVG, and every visitor gets that copy. It is also the observer: Spring registers it as a listener for the Published event. Meanwhile, a @Scheduled job rebuilds the card every 15 minutes with fresh GitHub data.',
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

// Transitional story chapter: the old Theory walkthrough (same scene, theory code only).
const theoryLines = [[1, 2, 3, 9], [11, 12], [13, 16, 17], [2, 17], [22, 26, 30]];
const story: Diagram = {
	...project,
	steps: project.steps.map((s, i) => ({ ...s, code: { theory: theoryLines[i] } })),
	code: { theory: { lang: 'java', source: theory } },
};

const page: PageDiagrams = { story, project };
export default page;
