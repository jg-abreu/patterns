import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: a pottery studio's Thursday class has three wheels. The commented-out inscrever() on top
// is the naive version (steps 1-2), where a full class just says no; the rest is a waitlist with
// positions, promotion of the first in line, one notice to that student only, and renumbering.
const theory = `// naive Atelie: a full class just says no
// Inscricao inscrever(Aluno aluno) {
//     if (contar(Status.CONFIRMADA) >= TORNOS) throw new TurmaLotada();
//     return guardar(new Inscricao(aluno, Status.CONFIRMADA, null));
// }

class Atelie {
    private static final int TORNOS = 3;
    private final List<Inscricao> inscricoes = new ArrayList<>();
    private final Avisos avisos;

    Atelie(Avisos avisos) { this.avisos = avisos; }

    Inscricao inscrever(Aluno aluno) {
        if (contar(Status.CONFIRMADA) < TORNOS)
            return guardar(new Inscricao(aluno, Status.CONFIRMADA, null));
        int posicao = (int) contar(Status.NA_FILA) + 1;
        return guardar(new Inscricao(aluno, Status.NA_FILA, posicao));
    }

    void desistir(Inscricao inscricao) {
        boolean liberouTorno = inscricao.status() == Status.CONFIRMADA;
        inscricao.cancelar();
        List<Inscricao> fila = naFilaPorPosicao();
        if (liberouTorno && !fila.isEmpty()) {
            Inscricao primeira = fila.remove(0);
            primeira.confirmar();
            avisos.enviar(primeira.aluno(), "Abriu um torno na quinta. É seu.");
        }
        int posicao = 1;
        for (Inscricao esperando : fila) esperando.mudarPosicao(posicao++);
    }

    private List<Inscricao> naFilaPorPosicao() {
        return inscricoes.stream()
                .filter(i -> i.status() == Status.NA_FILA)
                .sorted(Comparator.comparing(Inscricao::posicao))
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private long contar(Status status) {
        return inscricoes.stream().filter(i -> i.status() == status).count();
    }

    private Inscricao guardar(Inscricao inscricao) {
        inscricoes.add(inscricao);
        return inscricao;
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// Both chapters share one layout. Left column: who asks (top), the code that decides (middle) and
// where the notice goes (bottom). Middle column: the seats that are taken (top) and the waiting
// line (bottom), with the "move up" arrow between them. Top right: where a dropout ends up. The
// students are tokens; in the waiting line, the slot order is the queue order, and the box's
// sublabel spells out the stored positions.
const box = (id: string, label: [string, string], sub: [string, string], x: number, y: number, w: number) => ({
	id,
	label: L(label[0], label[1]),
	sublabel: L(sub[0], sub[1]),
	x,
	y: y - 14, // grown 28 around the same center so tokens get room below
	w,
	h: 128,
	kind: 'object' as const,
});
const TAKEN = [270, 30] as const;
const LINE = [270, 340] as const;
const OUT = [530, 30] as const;

const story: Diagram = {
	viewBox: [740, 500],
	nodes: [
		{ id: 'aluno', label: L('Aluno', 'Student'), sublabel: L('app do ateliê', 'studio app'), x: 20, y: 20, w: 180, h: 64, kind: 'client' },
		{ id: 'atelie', label: L('Ateliê', 'Atelie'), sublabel: L('inscrever · desistir', 'sign up · drop out'), x: 20, y: 200, w: 180, h: 72, kind: 'service' },
		{ id: 'avisos', label: L('Avisos', 'Avisos'), sublabel: L('mensagem no celular', 'text to the phone'), x: 20, y: 400, w: 180, h: 72, kind: 'service' },
		box('turma', ['Turma de quinta', 'Thursday class'], ['3 tornos', '3 wheels'], ...TAKEN, 200),
		box('fila', ['Lista de espera', 'Waiting list'], ['por posição', 'by position'], ...LINE, 200),
		box('saiu', ['Desistiu', 'Dropped out'], ['fora da turma', 'out of the class'], ...OUT, 190),
	],
	edges: [
		{ id: 'pede', from: 'aluno', to: 'atelie' },
		{ id: 'confirma', from: 'atelie', to: 'turma' },
		{ id: 'enfila', from: 'atelie', to: 'fila' },
		{ id: 'sobe', from: 'fila', to: 'turma' },
		{ id: 'desiste', from: 'turma', to: 'saiu' },
		{ id: 'avisa', from: 'atelie', to: 'avisos' },
	],
	tokens: [
		{ id: 'ana', label: L('Ana', 'Ana') },
		{ id: 'davi', label: L('Davi', 'Davi') },
		{ id: 'lia', label: L('Lia', 'Lia') },
		{ id: 'gil', label: L('Gil', 'Gil') },
		{ id: 'theo', label: L('Theo', 'Theo') },
		{ id: 'nina', label: L('Nina', 'Nina') },
		{ id: 'rafa', label: L('Rafa', 'Rafa') },
		{ id: 'bruno', label: L('Bruno', 'Bruno') },
	],
	steps: [
		{
			title: L('Três tornos, e o quarto ouve "lotado"', 'Three wheels, and the fourth hears "full"'),
			text: L(
				'Um ateliê de cerâmica tem três tornos na turma de quinta, e Ana, Davi e Lia já estão inscritos. O Theo tenta pelo app, e a primeira versão de inscrever() só sabe contar e dizer não: TurmaLotada.',
				'A pottery studio has three wheels in its Thursday class, and Ana, Davi and Lia are already signed up. Theo tries through the app, and the first version of inscrever() can only count and say no: TurmaLotada.',
			),
			nodes: { aluno: 'active', atelie: 'active', turma: 'active' },
			edges: { pede: 'flow', confirma: 'static' },
			labels: { turma: L('3 de 3 tornos', '3 of 3 wheels') },
			messages: [msg('pede', 'inscrever(Theo)', 'inscrever(Theo)', 0), msg('pede', 'TurmaLotada', 'TurmaLotada', 1, true)],
			tokens: { ana: { at: 'turma', slot: 0 }, davi: { at: 'turma', slot: 1 }, lia: { at: 'turma', slot: 2 } },
			code: { theory: [2, 3, 4] },
		},
		{
			title: L('Na quarta, um torno fica vazio', 'On Wednesday, a wheel sits empty'),
			text: L(
				'O Davi desiste na véspera. Há um torno livre e alguém que o queria, mas o "não" não guardou o Theo em lugar nenhum. A dona do ateliê manda mensagem para quem lembra, e quem responde primeiro leva a vaga, não quem pediu primeiro.',
				'Davi drops out the day before. There is a free wheel and someone who wanted it, but the "no" kept Theo nowhere. The owner texts whoever she remembers, and whoever answers first gets the seat, not whoever asked first.',
			),
			nodes: { aluno: 'done', atelie: 'active', turma: 'active', saiu: 'active' },
			edges: { pede: 'static', confirma: 'static', desiste: 'flow' },
			labels: { turma: L('2 de 3 tornos', '2 of 3 wheels') },
			tokens: { davi: { at: 'saiu' } },
			code: { theory: [3] },
		},
		{
			title: L('Lotou? Entra na lista com número', 'Full? Join the list with a number'),
			text: L(
				'Na semana seguinte, a turma enche com Ana, Gil e Lia. Agora inscrever() confere os tornos e, se não sobrou nenhum, põe o aluno na lista com posição = quantos já esperam + 1. Theo fica 1, Nina 2, Rafa 3.',
				'The next week, the class fills up with Ana, Gil and Lia. Now inscrever() checks the wheels and, if none is left, puts the student on the list with position = how many already wait + 1. Theo is 1, Nina 2, Rafa 3.',
			),
			nodes: { aluno: 'active', atelie: 'active', turma: 'active', fila: 'active', saiu: 'dim' },
			edges: { pede: 'flow', confirma: 'static', enfila: 'flow', desiste: 'static' },
			labels: { turma: L('3 de 3 tornos', '3 of 3 wheels'), fila: L('Theo 1 · Nina 2 · Rafa 3', 'Theo 1 · Nina 2 · Rafa 3') },
			messages: [msg('pede', 'inscrever(Theo)', 'inscrever(Theo)', 0), msg('enfila', 'posição 1', 'position 1', 1)],
			tokens: {
				davi: null,
				gil: { at: 'turma', slot: 1 },
				theo: { at: 'fila', slot: 0 },
				nina: { at: 'fila', slot: 1 },
				rafa: { at: 'fila', slot: 2 },
			},
			code: { theory: [14, 15, 16, 17, 18] },
		},
		{
			title: L('Sai um confirmado: sobe o primeiro, e só ele é avisado', 'A confirmed student leaves: the first moves up, and only he is told'),
			text: L(
				'A Lia desiste. Como ela ocupava um torno, desistir() pega a lista ordenada por posição e confirma o primeiro, o Theo. Só ele recebe a mensagem: ninguém mais corre atrás da vaga, e a ordem de chegada vale.',
				'Lia drops out. Since she held a wheel, desistir() takes the list sorted by position and confirms the first, Theo. Only he gets the text: nobody else races for the seat, and arrival order counts.',
			),
			nodes: { aluno: 'done', atelie: 'active', turma: 'active', fila: 'active', saiu: 'active', avisos: 'active' },
			edges: { pede: 'static', confirma: 'static', enfila: 'static', sobe: 'flow', desiste: 'flow', avisa: 'flow' },
			labels: { fila: L('Nina 2 · Rafa 3', 'Nina 2 · Rafa 3') },
			messages: [msg('avisa', 'Theo: é seu', 'Theo: it is yours', 0)],
			tokens: {
				lia: { at: 'saiu' },
				theo: { at: 'turma', slot: 2 },
				nina: { at: 'fila', slot: 0 },
				rafa: { at: 'fila', slot: 1 },
			},
			code: { theory: [21, 22, 23, 24, 25, 26, 27, 28] },
		},
		{
			title: L('Todo mundo sobe uma posição', 'Everyone moves up one place'),
			text: L(
				'No fim de desistir(), um laço renumera quem ficou: Nina 1, Rafa 2. Sem ele, o Bruno chegaria e ganharia 2 + 1 = 3, o mesmo número da Rafa. Com ele, o 3 é só dele. É como a lista de duplas na rede de vôlei da praia: quando uma dupla entra, a de cima é chamada pelo nome e as outras sobem uma linha.',
				'At the end of desistir(), a loop renumbers whoever is left: Nina 1, Rafa 2. Without it, Bruno would arrive and get 2 + 1 = 3, the same number as Rafa. With it, 3 is his alone. It is like the list of pairs by a beach volleyball net: when a pair goes on court, the top one is called by name and the rest move up a line.',
			),
			nodes: { aluno: 'active', atelie: 'active', turma: 'done', fila: 'active', saiu: 'dim', avisos: 'done' },
			edges: { pede: 'flow', confirma: 'static', enfila: 'flow', sobe: 'static', desiste: 'static', avisa: 'static' },
			labels: { fila: L('Nina 1 · Rafa 2 · Bruno 3', 'Nina 1 · Rafa 2 · Bruno 3') },
			messages: [msg('pede', 'inscrever(Bruno)', 'inscrever(Bruno)', 0), msg('enfila', 'posição 3', 'position 3', 1)],
			tokens: { bruno: { at: 'fila', slot: 2 } },
			code: { theory: [17, 30, 31] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: SessionService.java lines 107-165, from enroll()'s capacity check to the saveAll that
// ends cancelEnrollment's waitlist work. Relative line = file line - 106: 1-6 count CONFIRMED and
// confirm while below spots, 8-17 waitlist with position = WAITLISTED count + 1, 20
// SessionFullException, 35-38 previous status and CANCELLED (the state page's part), 40 the
// waitlist ordered by queue_position, 42-47 promotion + SPOT_PROMOTED, 50-57 renumbering, 59
// saveAll.
const project: Diagram = {
	viewBox: [740, 500],
	nodes: [
		{ id: 'student', label: L('Aluno', 'Student'), sublabel: L('POST …/enrollments', 'POST …/enrollments'), x: 20, y: 20, w: 180, h: 64, kind: 'client' },
		{ id: 'service', label: L('SessionService', 'SessionService'), sublabel: L('enroll · cancel', 'enroll · cancel'), x: 20, y: 200, w: 180, h: 72, kind: 'service' },
		{ id: 'notification', label: L('notification', 'notification'), sublabel: L('tabela', 'table'), x: 20, y: 400, w: 180, h: 72, kind: 'db' },
		box('confirmed', ['CONFIRMED', 'CONFIRMED'], ['spots = 2', 'spots = 2'], ...TAKEN, 200),
		box('waitlisted', ['WAITLISTED', 'WAITLISTED'], ['queue_position', 'queue_position'], ...LINE, 200),
		box('cancelled', ['CANCELLED', 'CANCELLED'], ['posição null', 'position null'], ...OUT, 190),
	],
	edges: [
		{ id: 'request', from: 'student', to: 'service' },
		{ id: 'toConfirmed', from: 'service', to: 'confirmed' },
		{ id: 'toWaitlist', from: 'service', to: 'waitlisted' },
		{ id: 'promote', from: 'waitlisted', to: 'confirmed' },
		{ id: 'cancel', from: 'confirmed', to: 'cancelled' },
		{ id: 'notify', from: 'service', to: 'notification' },
	],
	tokens: [
		{ id: 'ivo', label: L('Ivo', 'Ivo') },
		{ id: 'malu', label: L('Malu', 'Malu') },
		{ id: 'otto', label: L('Otto', 'Otto') },
		{ id: 'jade', label: L('Jade', 'Jade') },
		{ id: 'lucas', label: L('Lucas', 'Lucas') },
		{ id: 'bea', label: L('Bea', 'Bea') },
	],
	steps: [
		{
			title: L('A vaga é uma contagem de CONFIRMED', 'A spot is a count of CONFIRMED'),
			text: L(
				'Agora no meu sistema de monitorias. Uma sessão tem spots = 2 e aceita fila. Não existe coluna de vagas ocupadas: a cada inscrição, enroll() conta as matrículas CONFIRMED da sessão e, se a conta está abaixo de spots, grava mais uma. Ivo e Malu entram assim.',
				'Now in my tutoring management system. A session has spots = 2 and takes a waitlist. There is no column for taken spots: on every sign-up, enroll() counts the session\'s CONFIRMED enrollments and, if the count is below spots, stores one more. Ivo and Malu get in that way.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'active' },
			edges: { request: 'flow', toConfirmed: 'flow' },
			labels: { confirmed: L('2 de 2 vagas', '2 of 2 spots') },
			messages: [msg('request', 'POST (Malu)', 'POST (Malu)', 0), msg('toConfirmed', '1 < 2', '1 < 2', 1)],
			tokens: { ivo: { at: 'confirmed', slot: 0 }, malu: { at: 'confirmed', slot: 1 } },
			code: { mine: [1, 3, 4, 5] },
		},
		{
			title: L('Sessão cheia: WAITLISTED, com posição', 'Session full: WAITLISTED, with a position'),
			text: L(
				'Com 2 de 2, o Otto vai para a fila: enroll() conta os WAITLISTED e grava queue_position = contagem + 1. Ele fica 1, a Jade 2. Se a sessão não aceitasse fila, o mesmo ponto lançaria SessionFullException, que vira 409.',
				'At 2 of 2, Otto goes to the waitlist: enroll() counts the WAITLISTED ones and stores queue_position = count + 1. He gets 1, Jade 2. If the session took no waitlist, the same spot would throw SessionFullException, which becomes a 409.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'done', waitlisted: 'active' },
			edges: { request: 'flow', toConfirmed: 'static', toWaitlist: 'flow' },
			labels: { waitlisted: L('Otto 1 · Jade 2', 'Otto 1 · Jade 2') },
			messages: [msg('request', 'POST (Jade)', 'POST (Jade)', 0), msg('toWaitlist', 'posição 1 + 1', 'position 1 + 1', 1)],
			tokens: { otto: { at: 'waitlisted', slot: 0 }, jade: { at: 'waitlisted', slot: 1 } },
			code: { mine: [8, 9, 11, 13, 15, 17, 20] },
		},
		{
			title: L('A Malu cancela, e a fila é lida em ordem', 'Malu cancels, and the queue is read in order'),
			text: L(
				'A Malu cancela a matrícula. A troca de status é a história da página State; aqui importa o que vem depois: o service guarda que ela era CONFIRMED e busca os WAITLISTED da sessão ordenados por queue_position, do 1 para cima.',
				'Malu cancels her enrollment. The status change is the State page\'s story; what matters here is what comes next: the service remembers she was CONFIRMED and loads the session\'s WAITLISTED enrollments ordered by queue_position, from 1 up.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'active', waitlisted: 'active', cancelled: 'active' },
			edges: { request: 'flow', toConfirmed: 'static', toWaitlist: 'static', cancel: 'flow' },
			labels: { confirmed: L('1 de 2 vagas', '1 of 2 spots') },
			messages: [msg('request', 'PATCH /cancel', 'PATCH /cancel', 0)],
			tokens: { malu: { at: 'cancelled' } },
			code: { mine: [35, 37, 38, 40] },
		},
		{
			title: L('O primeiro sobe e ganha um SPOT_PROMOTED', 'The first moves up and gets a SPOT_PROMOTED'),
			text: L(
				'Como saiu um CONFIRMED e a fila não está vazia, o primeiro da lista, o Otto, vira CONFIRMED e perde a posição. O service grava uma linha na tabela notification com o tipo SPOT_PROMOTED, para o Otto. É uma linha no banco, não um e-mail.',
				'Since a CONFIRMED enrollment left and the queue is not empty, the first in the list, Otto, becomes CONFIRMED and loses his position. The service stores a row in the notification table with type SPOT_PROMOTED, for Otto. It is a database row, not an email.',
			),
			nodes: { student: 'done', service: 'active', confirmed: 'active', waitlisted: 'active', cancelled: 'done', notification: 'active' },
			edges: { request: 'static', toConfirmed: 'static', toWaitlist: 'static', promote: 'flow', cancel: 'static', notify: 'flow' },
			labels: { confirmed: L('2 de 2 vagas', '2 of 2 spots'), waitlisted: L('Jade 2', 'Jade 2') },
			messages: [msg('notify', 'SPOT_PROMOTED', 'SPOT_PROMOTED', 0)],
			tokens: { otto: { at: 'confirmed', slot: 1 }, jade: { at: 'waitlisted', slot: 0 } },
			code: { mine: [42, 43, 44, 45, 46, 47] },
		},
		{
			title: L('As posições são renumeradas', 'The positions are renumbered'),
			text: L(
				'Ainda no mesmo cancelamento, um laço passa pela lista lida antes, pula o Otto, que já é CONFIRMED, e dá 1, 2, 3… a quem continua esperando: a Jade vira 1. É isso que mantém a conta + 1 do enroll() certa. O laço também roda quando quem cancela estava na fila.',
				'Still in the same cancellation, a loop walks the list it loaded, skips Otto, who is CONFIRMED now, and hands out 1, 2, 3… to whoever is still waiting: Jade becomes 1. That is what keeps enroll()\'s count + 1 right. The loop also runs when the one cancelling was in the queue.',
			),
			nodes: { student: 'dim', service: 'active', confirmed: 'done', waitlisted: 'active', cancelled: 'dim', notification: 'done' },
			edges: { request: 'static', toConfirmed: 'static', toWaitlist: 'static', promote: 'static', cancel: 'static', notify: 'static' },
			labels: { waitlisted: L('Jade 1', 'Jade 1') },
			code: { mine: [50, 52, 53, 54, 55, 59] },
		},
		{
			title: L('Dois pedidos no mesmo instante', 'Two requests at the same instant'),
			text: L(
				'Lucas e Bea se inscrevem juntos. enroll() não tem @Transactional, trava nem @Version, e nenhuma constraint impede posição repetida: as duas contagens veem só a Jade, e os dois ganham posição 2. Com uma vaga sobrando, a mesma corrida daria dois CONFIRMED e a sessão passaria de spots.',
				'Lucas and Bea sign up together. enroll() has no @Transactional, lock or @Version, and no constraint forbids a repeated position: both counts see only Jade, and both get position 2. With one spot left, the same race would give two CONFIRMED and the session would go over spots.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'done', waitlisted: 'active', cancelled: 'dim', notification: 'dim' },
			edges: { request: 'flow', toConfirmed: 'static', toWaitlist: 'flow', promote: 'static', cancel: 'static', notify: 'static' },
			labels: { waitlisted: L('Jade 1 · Lucas 2 · Bea 2', 'Jade 1 · Lucas 2 · Bea 2') },
			messages: [
				msg('request', 'POST (Lucas)', 'POST (Lucas)', 0),
				msg('request', 'POST (Bea)', 'POST (Bea)', 1),
				msg('toWaitlist', 'posição 2', 'position 2', 2),
				msg('toWaitlist', 'posição 2', 'position 2', 3),
			],
			tokens: { lucas: { at: 'waitlisted', slot: 1 }, bea: { at: 'waitlisted', slot: 2 } },
			code: { mine: [1, 3, 9, 11] },
		},
	],
	code: {
		mine: {
			repo: 'tutoring-management-system',
			commit: '3741dafc97d4d08a3414ac9a6a94ebd6c26bf95d',
			path: 'src/main/java/com/joaoguilherme/tutoringmanagementsystem/service/SessionService.java',
			lines: [107, 165],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
