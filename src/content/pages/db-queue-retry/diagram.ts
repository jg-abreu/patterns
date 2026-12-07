import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: a kids' football school has to tell every family that Saturday's game is off. The
// commented-out cancelarJogo() on top is the naive version (steps 1-2), one SMS per family
// inside the request; the rest is a table used as a queue, with claims, retries and a give-up.
const theory = `// naive cancelarJogo(): one SMS per family, inside the request
// void cancelarJogo(Jogo jogo) {
//     jogo.cancelar();
//     for (Familia familia : jogo.familias())
//         sms.enviar(familia.telefone(), "Sábado sem jogo: choveu");
// }

class Escolinha {
    void cancelarJogo(Jogo jogo) {
        jogo.cancelar();
        for (Familia familia : jogo.familias())
            jdbc.update("INSERT INTO avisos (telefone, texto) VALUES (?, ?)",
                    familia.telefone(), "Sábado sem jogo: choveu");
    }
}

// The same class runs on two machines, A and B, against the same table.
class Mensageiro {
    private static final int MAX_TENTATIVAS = 5;

    @Scheduled(fixedDelay = 30_000)
    void rodada() {
        Optional<Aviso> proximo;
        while ((proximo = reivindicar()).isPresent()) {
            Aviso aviso = proximo.get();
            try {
                sms.enviar(aviso.telefone(), aviso.texto());
                marcar(aviso, "enviado", Instant.now());
            } catch (SmsIndisponivel e) {
                String status = aviso.tentativas() >= MAX_TENTATIVAS ? "falhou" : "pendente";
                Duration espera = Duration.ofMinutes(1L << (aviso.tentativas() - 1));
                marcar(aviso, status, Instant.now().plus(espera));
            }
        }
    }

    Optional<Aviso> reivindicar() {
        return jdbc.query("""
                UPDATE avisos SET status = 'enviando', tentativas = tentativas + 1,
                                  proxima_tentativa = now() + interval '5 minutes'
                WHERE id = (SELECT id FROM avisos
                            WHERE status IN ('pendente', 'enviando') AND tentativas < 5
                              AND proxima_tentativa <= now()
                            ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1)
                RETURNING id, telefone, texto, tentativas
                """, Aviso::daLinha).stream().findFirst();
    }

    // Only the machine that holds this attempt may write; an old lease is ignored.
    void marcar(Aviso aviso, String status, Instant quando) {
        jdbc.update("UPDATE avisos SET status = ?, proxima_tentativa = ? WHERE id = ? AND tentativas = ?",
                status, Timestamp.from(quando), aviso.id(), aviso.tentativas());
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// Both chapters share one layout. Left column: who writes the row (top) and the two workers
// (bottom). Middle: the outside service on top, the waiting status below it. Right column: the
// status a claimed row is in, with where it can go next above and below it. The messages are
// tokens that slide between the status boxes.
const status = (id: string, label: string, sub: [string, string], x: number, y: number) => ({
	id,
	label: L(label, label),
	sublabel: L(sub[0], sub[1]),
	x,
	y: y - 14, // grown 28 around the same center so tokens get room below
	w: 190,
	h: 128,
	kind: 'object' as const,
});
const PENDING = [260, 180] as const;
const SENDING = [520, 180] as const;
const SENT = [520, 20] as const;
const FAILED = [520, 380] as const;

const story: Diagram = {
	viewBox: [740, 500],
	nodes: [
		{ id: 'coach', label: L('Técnico', 'Coach'), sublabel: L('cancela o jogo', 'calls the game off'), x: 20, y: 20, w: 180, h: 64, kind: 'client' },
		{ id: 'app', label: L('Escolinha', 'Escolinha'), sublabel: L('app da escolinha', 'school app'), x: 20, y: 150, w: 180, h: 72, kind: 'service' },
		{ id: 'gateway', label: L('Gateway SMS', 'SMS gateway'), sublabel: L('serviço de fora', 'outside service'), x: 260, y: 20, w: 190, h: 72, kind: 'service' },
		{ id: 'workerA', label: L('Mensageiro A', 'Mensageiro A'), sublabel: L('máquina A', 'machine A'), x: 20, y: 290, w: 180, h: 64, kind: 'service' },
		{ id: 'workerB', label: L('Mensageiro B', 'Mensageiro B'), sublabel: L('máquina B', 'machine B'), x: 20, y: 410, w: 180, h: 64, kind: 'service' },
		status('pendente', 'pendente', ['esperando a vez', 'waiting its turn'], ...PENDING),
		status('enviando', 'enviando', ['reservado por 5 min', 'held for 5 min'], ...SENDING),
		status('enviado', 'enviado', ['família avisada', 'family told'], ...SENT),
		status('falhou', 'falhou', ['ligar para a família', 'call the family'], ...FAILED),
	],
	edges: [
		{ id: 'cancel', from: 'coach', to: 'app' },
		{ id: 'direct', from: 'app', to: 'gateway' },
		{ id: 'insert', from: 'app', to: 'pendente' },
		{ id: 'claimA', from: 'workerA', to: 'pendente' },
		{ id: 'claimB', from: 'workerB', to: 'pendente' },
		{ id: 'take', from: 'pendente', to: 'enviando' },
		{ id: 'sms', from: 'enviando', to: 'gateway' },
		{ id: 'ok', from: 'enviando', to: 'enviado' },
		{ id: 'back', from: 'enviando', to: 'pendente', curve: -50 },
		{ id: 'giveUp', from: 'enviando', to: 'falhou' },
	],
	tokens: [
		{ id: 'leo', label: L('Léo', 'Léo') },
		{ id: 'duda', label: L('Duda', 'Duda') },
		{ id: 'gabi', label: L('Gabi', 'Gabi') },
	],
	steps: [
		{
			title: L('Choveu, e o jogo de sábado caiu', "It rained, and Saturday's game is off"),
			text: L(
				'O técnico da escolinha cancela o jogo no app, e as famílias do Léo, da Duda e da Gabi precisam saber antes das 8h. A primeira versão manda um SMS por família ali mesmo, dentro do clique do técnico.',
				"The football school's coach calls the game off in the app, and the families of Léo, Duda and Gabi need to know before 8 a.m. The first version sends one SMS per family right there, inside the coach's click.",
			),
			nodes: { coach: 'active', app: 'active', gateway: 'active' },
			edges: { cancel: 'flow', direct: 'flow' },
			messages: [msg('cancel', 'cancelarJogo()', 'cancelarJogo()', 0), msg('direct', 'SMS Léo', 'SMS Léo', 1), msg('direct', 'SMS Duda', 'SMS Duda', 2)],
			code: { theory: [2, 3, 4, 5] },
		},
		{
			title: L('O gateway cai no meio do laço', 'The gateway goes down mid-loop'),
			text: L(
				'O SMS do Léo sai, o da Duda estoura o tempo e a exceção derruba o laço: a Gabi nunca é avisada. O técnico vê um erro, clica de novo, e o Léo recebe o aviso duas vezes. Nada lembra quem já foi avisado.',
				"Léo's SMS goes out, Duda's times out and the exception breaks the loop: Gabi is never told. The coach sees an error, clicks again, and Léo gets the notice twice. Nothing remembers who was already told.",
			),
			nodes: { coach: 'active', app: 'active', gateway: 'dim' },
			edges: { cancel: 'static', direct: 'flow' },
			labels: { gateway: L('fora do ar', 'down') },
			messages: [msg('direct', 'SMS Duda', 'SMS Duda', 0), msg('direct', 'timeout', 'timeout', 1, true)],
			code: { theory: [4, 5] },
		},
		{
			title: L('Primeiro grava, depois envia', 'Store first, send later'),
			text: L(
				'Agora o clique só grava uma linha por família na tabela avisos, com status pendente, e responde na hora. Gravar no banco não depende do gateway: os três avisos estão salvos mesmo que o SMS esteja fora do ar.',
				'Now the click only stores one row per family in the avisos table, with status pendente, and answers right away. Writing to the database does not depend on the gateway: all three notices are saved even while SMS is down.',
			),
			nodes: { coach: 'done', app: 'active', gateway: 'dim', pendente: 'active' },
			edges: { cancel: 'static', direct: 'idle', insert: 'flow' },
			messages: [msg('insert', 'INSERT ×3', 'INSERT ×3', 0)],
			tokens: { leo: { at: 'pendente', slot: 0 }, duda: { at: 'pendente', slot: 1 }, gabi: { at: 'pendente', slot: 2 } },
			code: { theory: [8, 9, 10, 11, 12, 13] },
		},
		{
			title: L('Dois mensageiros, nenhum aviso repetido', 'Two messengers, no notice sent twice'),
			text: L(
				'O Mensageiro roda nas máquinas A e B. Cada um pega um aviso com um UPDATE que trava a linha e a marca enviando por 5 minutos. A trava o do Léo; B chega no mesmo instante, pula a linha travada (SKIP LOCKED) e leva o da Duda. A Gabi espera a vez.',
				'Mensageiro runs on machines A and B. Each takes one notice with an UPDATE that locks the row and marks it enviando for 5 minutes. A locks Léo\'s; B arrives at the same instant, skips the locked row (SKIP LOCKED) and takes Duda\'s. Gabi waits her turn.',
			),
			nodes: { app: 'done', gateway: 'dim', workerA: 'active', workerB: 'active', pendente: 'active', enviando: 'active' },
			edges: { insert: 'static', claimA: 'flow', claimB: 'flow', take: 'flow' },
			messages: [msg('claimA', 'pega Léo', 'takes Léo', 0), msg('claimB', 'pula Léo, pega Duda', 'skips Léo, takes Duda', 1)],
			tokens: { leo: { at: 'enviando', slot: 0 }, duda: { at: 'enviando', slot: 1 } },
			code: { theory: [18, 24, 39, 40, 41, 42, 43, 44] },
		},
		{
			title: L('Deu certo, ou tenta de novo mais tarde', 'It worked, or try again later'),
			text: L(
				'O gateway voltou: o SMS do Léo sai e o aviso vira enviado. O da Duda falha e volta para pendente com espera de 1, 2, 4 e 8 minutos; na quinta falha, vai para falhou, e alguém liga. É como o quadro de entregas de uma floricultura: o entregador põe o nome no cartão que levou, e quem não achou ninguém em casa devolve o cartão com a hora da próxima volta.',
				"The gateway is back: Léo's SMS goes out and the notice becomes enviado. Duda's fails and returns to pendente after waiting 1, 2, 4 and 8 minutes; on the fifth failure it goes to falhou, and someone calls. It is like a florist's delivery board: a courier writes their name on the card they took, and one who found nobody home brings the card back with the time of the next round.",
			),
			nodes: { app: 'dim', gateway: 'active', workerA: 'active', workerB: 'active', pendente: 'active', enviando: 'active', enviado: 'active', falhou: 'dim' },
			edges: { claimA: 'static', claimB: 'static', take: 'static', sms: 'flow', ok: 'flow', back: 'flow', giveUp: 'static' },
			labels: { gateway: L('de volta', 'back up') },
			messages: [msg('sms', 'SMS Léo', 'SMS Léo', 0), msg('sms', 'SMS Duda', 'SMS Duda', 1), msg('sms', 'erro', 'error', 2, true)],
			tokens: { leo: { at: 'enviado' }, duda: { at: 'pendente', slot: 1 } },
			code: { theory: [27, 28, 29, 30, 31, 32, 50, 51] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: ContactDeliveryWorker.java lines 22-59, the whole deliver() method. Relative line =
// file line - 21: 1-2 @Scheduled + signature, 3-6 the sweep that marks exhausted rows failed,
// 7 up to ten claims per round, 9-15 the claim (10 sending + attempts + lease, 12 due rows,
// 13 FOR UPDATE SKIP LOCKED, 15 lease = now + 300 s), 19 nothing due, 21-23 SMTP send,
// 24-28 sent only if the attempt still matches, 29-35 failure: 33 failed after 5, 34 backoff.
const project: Diagram = {
	viewBox: [740, 500],
	nodes: [
		{ id: 'visitor', label: L('Visitante', 'Visitor'), sublabel: L('form de contato', 'contact form'), x: 20, y: 20, w: 180, h: 64, kind: 'client' },
		{ id: 'api', label: L('ContactSubmission', 'ContactSubmission'), sublabel: L('POST /api/contact', 'POST /api/contact'), x: 20, y: 150, w: 180, h: 72, kind: 'service' },
		{ id: 'smtp', label: L('SMTP', 'SMTP'), sublabel: L('SmtpContactNotifier', 'SmtpContactNotifier'), x: 260, y: 20, w: 190, h: 72, kind: 'service' },
		{ id: 'workerA', label: L('Worker · A', 'Worker · A'), sublabel: L('instância A', 'instance A'), x: 20, y: 290, w: 180, h: 64, kind: 'service' },
		{ id: 'workerB', label: L('Worker · B', 'Worker · B'), sublabel: L('instância B', 'instance B'), x: 20, y: 410, w: 180, h: 64, kind: 'service' },
		status('pending', 'pending', ['na fila', 'queued'], ...PENDING),
		status('sending', 'sending', ['lease de 5 min', '5-min lease'], ...SENDING),
		status('sent', 'sent', ['sent_at gravado', 'sent_at stored'], ...SENT),
		status('failed', 'failed', ['5 tentativas', '5 attempts'], ...FAILED),
	],
	edges: [
		{ id: 'post', from: 'visitor', to: 'api' },
		{ id: 'insert', from: 'api', to: 'pending' },
		{ id: 'claimA', from: 'workerA', to: 'pending' },
		{ id: 'claimB', from: 'workerB', to: 'pending' },
		{ id: 'take', from: 'pending', to: 'sending' },
		{ id: 'send', from: 'sending', to: 'smtp' },
		{ id: 'ok', from: 'sending', to: 'sent' },
		{ id: 'back', from: 'sending', to: 'pending', curve: -50 },
		{ id: 'giveUp', from: 'sending', to: 'failed' },
	],
	tokens: [
		{ id: 'm7', label: L('#7', '#7') },
		{ id: 'm8', label: L('#8', '#8') },
	],
	steps: [
		{
			title: L('A mensagem vira uma linha pending', 'The message becomes a pending row'),
			text: L(
				'Agora no meu portfólio. O formulário de contato faz POST /api/contact, o controller insere a linha em contact_messages, cujo status nasce pending por padrão, e responde 202 sem prometer e-mail. Duas mensagens, #7 e #8, esperam. O envio fica com um método @Scheduled que roda a cada 60 s.',
				'Now in my portfolio. The contact form sends POST /api/contact, the controller inserts the row into contact_messages, whose status defaults to pending, and answers 202 without promising an email. Two messages, #7 and #8, are waiting. Sending is left to a @Scheduled method that runs every 60 s.',
			),
			nodes: { visitor: 'active', api: 'active', pending: 'active' },
			edges: { post: 'flow', insert: 'flow' },
			messages: [msg('post', 'POST /api/contact', 'POST /api/contact', 0), msg('insert', 'INSERT', 'INSERT', 1)],
			tokens: { m7: { at: 'pending', slot: 0 }, m8: { at: 'pending', slot: 1 } },
			code: { mine: [1, 2] },
		},
		{
			title: L('Reivindicar com FOR UPDATE SKIP LOCKED', 'Claiming with FOR UPDATE SKIP LOCKED'),
			text: L(
				'O compose de produção sobe duas instâncias da API, A e B, e com o envio ligado as duas rodam o worker. Cada uma reivindica até dez linhas por rodada, uma por vez, num único UPDATE: status sending, attempts + 1 e next_attempt_at = agora + 300 s, o lease. A trava a #7; B pula a linha travada e leva a #8.',
				'The production compose file starts two API instances, A and B, and with delivery switched on both run the worker. Each claims up to ten rows per round, one at a time, in a single UPDATE: status sending, attempts + 1 and next_attempt_at = now + 300 s, the lease. A locks #7; B skips the locked row and takes #8.',
			),
			nodes: { visitor: 'done', api: 'done', workerA: 'active', workerB: 'active', pending: 'active', sending: 'active' },
			edges: { post: 'static', insert: 'static', claimA: 'flow', claimB: 'flow', take: 'flow' },
			messages: [msg('claimA', 'trava #7', 'locks #7', 0), msg('claimB', 'pula #7, pega #8', 'skips #7, takes #8', 1)],
			tokens: { m7: { at: 'sending', slot: 0 }, m8: { at: 'sending', slot: 1 } },
			code: { mine: [7, 9, 10, 11, 12, 13, 15] },
		},
		{
			title: L('O SMTP aceitou: sent', 'SMTP accepted it: sent'),
			text: L(
				'O e-mail sai fora de qualquer transação longa. Só depois que o SMTP aceita, a linha vira sent com sent_at, e o UPDATE confere status = sending e o mesmo attempts da reivindicação. Se o lease já tivesse vencido e outro worker pegado a linha, essa escrita não mudaria nada.',
				'The email goes out with no long transaction open. Only after SMTP accepts it does the row become sent with sent_at, and the UPDATE checks status = sending and the same attempts as the claim. If the lease had expired and another worker had taken the row, this write would change nothing.',
			),
			nodes: { workerA: 'active', workerB: 'active', pending: 'done', sending: 'active', smtp: 'active', sent: 'active' },
			edges: { claimA: 'static', claimB: 'static', take: 'static', send: 'flow', ok: 'flow' },
			messages: [msg('send', 'send(#7)', 'send(#7)', 0), msg('send', 'OK', 'OK', 1, true)],
			tokens: { m7: { at: 'sent' } },
			code: { mine: [21, 22, 23, 24, 25, 26, 27, 28] },
		},
		{
			title: L('O SMTP falhou: volta para pending', 'SMTP failed: back to pending'),
			text: L(
				'Com a #8, o SMTP lança MailException. A linha volta para pending com next_attempt_at = agora + 60 s << (attempts − 1): espera 1, 2, 4 e 8 minutos depois de cada falha. Até lá, nenhuma rodada a pega.',
				'With #8, SMTP throws MailException. The row returns to pending with next_attempt_at = now + 60 s << (attempts − 1): it waits 1, 2, 4 and 8 minutes after each failure. Until then, no round picks it up.',
			),
			nodes: { workerA: 'done', workerB: 'active', pending: 'active', sending: 'active', smtp: 'dim', sent: 'done' },
			edges: { ok: 'static', send: 'flow', back: 'flow' },
			labels: { pending: L('#8: de novo em 1 min', '#8: again in 1 min') },
			messages: [msg('send', 'send(#8)', 'send(#8)', 0), msg('send', 'MailException', 'MailException', 1, true)],
			tokens: { m8: { at: 'pending', slot: 1 } },
			code: { mine: [29, 30, 31, 32, 33, 34, 35] },
		},
		{
			title: L('Um worker morre segurando a linha', 'A worker dies holding the row'),
			text: L(
				'Na tentativa seguinte, B reivindica a #8 e cai antes de responder. A linha fica em sending, mas o lease venceu em 5 minutos, e a consulta de reivindicação aceita sending com next_attempt_at no passado: outro worker a retoma. Por isso a entrega é pelo menos uma vez, e um e-mail pode chegar repetido.',
				'On the next attempt, B claims #8 and crashes before answering. The row stays in sending, but the lease runs out after 5 minutes, and the claim query accepts sending rows whose next_attempt_at is in the past: another worker picks it up. That is why delivery is at least once, and an email may arrive twice.',
			),
			nodes: { workerA: 'active', workerB: 'dim', pending: 'done', sending: 'active', smtp: 'done', sent: 'done' },
			edges: { claimA: 'static', claimB: 'flow', take: 'flow', send: 'static', back: 'static' },
			labels: { pending: L('na fila', 'queued'), sending: L('#8: lease vencido', '#8: lease expired') },
			messages: [msg('claimB', 'pega #8', 'takes #8', 0)],
			tokens: { m8: { at: 'sending', slot: 1 } },
			code: { mine: [10, 12, 15] },
		},
		{
			title: L('Na quinta falha, failed', 'On the fifth failure, failed'),
			text: L(
				'Quando a quinta tentativa falha, attempts >= 5 manda a linha direto para failed, e ela não é mais reivindicada. A varredura no começo de cada rodada cobre o outro caso: um quinto lease que venceu sem resposta também vira failed, em vez de tentar para sempre.',
				'When the fifth attempt fails, attempts >= 5 sends the row straight to failed, and it is never claimed again. The sweep at the start of each round covers the other case: a fifth lease that ran out with no answer also becomes failed, instead of retrying forever.',
			),
			nodes: { workerA: 'active', workerB: 'done', pending: 'done', sending: 'active', smtp: 'dim', sent: 'done', failed: 'active' },
			edges: { claimA: 'static', claimB: 'static', take: 'static', send: 'static', back: 'static', giveUp: 'flow' },
			labels: { sending: L('lease de 5 min', '5-min lease') },
			tokens: { m8: { at: 'failed' } },
			code: { mine: [3, 4, 5, 6, 33] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: 'api/src/main/java/dev/joaoabreu/portfolioapi/contact/ContactDeliveryWorker.java',
			lines: [22, 59],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
