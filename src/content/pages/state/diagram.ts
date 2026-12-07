import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: the one Saturday slot of a condo's barbecue grill. The commented-out Reserva on top is
// the naive enum with an if in every method (steps 1-3); the rest is the State version.
const theory = `// naive Reserva: an enum and an if in every method
// enum Status { CONFIRMADA, NA_FILA, CANCELADA }
// void cancelar() {
//     if (status == Status.CANCELADA) throw new TransicaoInvalida("já cancelada");
//     status = Status.CANCELADA;
// }
// void promover() {
//     if (status != Status.CONFIRMADA) status = Status.CONFIRMADA;
// }

interface EstadoReserva {
    EstadoReserva cancelar();
    EstadoReserva promover();
    boolean ocupaOSabado();
}

final class Confirmada implements EstadoReserva {
    public EstadoReserva cancelar() { return new Cancelada(); }
    public EstadoReserva promover() { throw new TransicaoInvalida("já confirmada"); }
    public boolean ocupaOSabado() { return true; }
}

final class NaFila implements EstadoReserva {
    public EstadoReserva cancelar() { return new Cancelada(); }
    public EstadoReserva promover() { return new Confirmada(); }
    public boolean ocupaOSabado() { return false; }
}

final class Cancelada implements EstadoReserva {
    public EstadoReserva cancelar() { throw new TransicaoInvalida("já cancelada"); }
    public EstadoReserva promover() { throw new TransicaoInvalida("reserva cancelada"); }
    public boolean ocupaOSabado() { return false; }
}

class Reserva {
    private EstadoReserva estado;

    Reserva(EstadoReserva inicial) { this.estado = inicial; }

    void cancelar() { estado = estado.cancelar(); }
    void promover() { estado = estado.promover(); }
    boolean ocupaOSabado() { return estado.ocupaOSabado(); }
}

class Churrasqueira {
    private final Deque<Reserva> fila = new ArrayDeque<>();

    void cancelar(Reserva reserva) {
        boolean liberouOSabado = reserva.ocupaOSabado();
        reserva.cancelar();
        fila.remove(reserva);
        if (liberouOSabado && !fila.isEmpty()) fila.poll().promover();
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// The caller top left, the object it talks to below it, and the state boxes on the right:
// confirmed on top, waitlist at the bottom, cancelled to the right of both. The reservation
// (story) and the enrollment (project) are tokens that slide between the state boxes.
const state = (id: string, label: string, sub: [string, string], x: number, y: number, kind: 'class' | 'object') => ({
	id,
	label: L(label, label),
	sublabel: L(sub[0], sub[1]),
	x,
	y: y - 14, // grown 28 around the same center so tokens get room below
	w: 190,
	h: 128,
	kind,
});

const story: Diagram = {
	viewBox: [720, 480],
	nodes: [
		{ id: 'app', label: L('Portaria', 'Front desk'), sublabel: L('app do condomínio', 'condo app'), x: 20, y: 60, w: 190, h: 64, kind: 'client' },
		{ id: 'grill', label: L('Churrasqueira', 'Churrasqueira'), sublabel: L('sábado: Marina', 'Saturday: Marina'), x: 20, y: 300, w: 190, h: 72, kind: 'class' },
		state('confirmada', 'Confirmada', ['ocupa o sábado', 'holds Saturday'], 270, 40, 'class'),
		state('naFila', 'NaFila', ['espera a vaga', 'waits for the slot'], 270, 330, 'class'),
		state('cancelada', 'Cancelada', ['não volta', 'no way back'], 510, 185, 'class'),
	],
	edges: [
		{ id: 'call', from: 'app', to: 'grill' },
		{ id: 'promote', from: 'naFila', to: 'confirmada' },
		{ id: 'cancelConfirmed', from: 'confirmada', to: 'cancelada' },
		{ id: 'cancelWaiting', from: 'naFila', to: 'cancelada' },
	],
	tokens: [
		{ id: 'marina', label: L('Marina', 'Marina') },
		{ id: 'rui', label: L('Rui', 'Rui') },
	],
	steps: [
		{
			title: L('Uma churrasqueira, um sábado', 'One grill, one Saturday'),
			text: L(
				'O condomínio tem uma churrasqueira e o sábado é disputado. A reserva da Marina está confirmada; a do Rui chegou depois e espera na fila. O que "cancelar" ou "promover" faz depende de em que situação cada reserva está.',
				"The building has one barbecue grill and Saturdays are in demand. Marina's booking is confirmed; Rui's came in later and waits in line. What \"cancel\" or \"promote\" does depends on where each booking stands.",
			),
			nodes: { app: 'active', grill: 'active', confirmada: 'active', naFila: 'done' },
			edges: { call: 'static', promote: 'static' },
			tokens: { marina: { at: 'confirmada' }, rui: { at: 'naFila' } },
			code: { theory: [2] },
		},
		{
			title: L('Um enum e um if', 'An enum and an if'),
			text: L(
				'A primeira versão guarda a situação num enum, e cada método confere o valor antes de agir. Marina cancela: cancelar() vê que ela não está CANCELADA e troca o status. O sábado fica livre.',
				'The first version keeps the situation in an enum, and each method checks the value before acting. Marina cancels: cancelar() sees she is not CANCELADA and switches the status. Saturday is free.',
			),
			nodes: { app: 'active', grill: 'active', confirmada: 'done', naFila: 'done', cancelada: 'active' },
			edges: { call: 'flow', promote: 'static', cancelConfirmed: 'flow', cancelWaiting: 'static' },
			labels: { grill: L('sábado: livre', 'Saturday: free') },
			messages: [msg('call', 'cancelar()', 'cancelar()', 0)],
			tokens: { marina: { at: 'cancelada' } },
			code: { theory: [3, 4, 5, 6] },
		},
		{
			title: L('O if de promover esqueceu um caso', "promover's if forgot a case"),
			text: L(
				'A portaria quer promover o Rui e clica na reserva errada, a da Marina. O if de promover() só pergunta se já está CONFIRMADA, e a reserva cancelada volta a valer. Para saber o que uma reserva cancelada pode fazer, é preciso ler todos os métodos.',
				"The front desk means to promote Rui and clicks the wrong booking, Marina's. promover()'s if only asks whether it is already CONFIRMADA, so the cancelled booking comes back to life. To know what a cancelled booking may do, you have to read every method.",
			),
			nodes: { app: 'active', grill: 'active', confirmada: 'active', naFila: 'dim', cancelada: 'done' },
			edges: { call: 'flow', promote: 'static', cancelConfirmed: 'static', cancelWaiting: 'static' },
			labels: { grill: L('sábado: Marina?!', 'Saturday: Marina?!') },
			messages: [msg('call', 'promover()', 'promover()', 0)],
			tokens: { marina: { at: 'confirmada' } },
			code: { theory: [7, 8, 9] },
		},
		{
			title: L('Cada situação vira uma classe', 'Each situation becomes a class'),
			text: L(
				'Com o State, Confirmada, NaFila e Cancelada implementam EstadoReserva, e a Reserva só repassa a chamada ao estado atual, que devolve o próximo. A Churrasqueira cancela a Marina, vê que ela ocupava o sábado e promove o primeiro da fila: o Rui.',
				'With State, Confirmada, NaFila and Cancelada implement EstadoReserva, and Reserva just forwards each call to its current state, which returns the next one. Churrasqueira cancels Marina, sees she held Saturday and promotes the first in line: Rui.',
			),
			nodes: { app: 'active', grill: 'active', confirmada: 'active', naFila: 'done', cancelada: 'active' },
			edges: { call: 'flow', promote: 'flow', cancelConfirmed: 'flow', cancelWaiting: 'static' },
			labels: { grill: L('sábado: Rui', 'Saturday: Rui') },
			messages: [msg('call', 'cancelar(Marina)', 'cancelar(Marina)', 0)],
			tokens: { marina: { at: 'cancelada' }, rui: { at: 'confirmada' } },
			code: { theory: [18, 25, 36, 40, 41, 49, 50, 52] },
		},
		{
			title: L('A reserva cancelada diz não sozinha', 'The cancelled booking says no on its own'),
			text: L(
				'A portaria erra de novo e chama promover() na Marina. Quem responde é a classe Cancelada, e ela só sabe dizer não. É como a pulseira de um resort: a cor decide o que o bar serve, e um plano novo chega com a pulseira e as regras dele, sem reeducar cada garçom.',
				"The front desk slips again and calls promover() on Marina. The answer comes from the Cancelada class, which only knows how to say no. It is like a resort wristband: its color decides what the bar serves, and a new plan arrives with its own wristband and rules, without retraining every waiter.",
			),
			nodes: { app: 'active', grill: 'done', confirmada: 'done', naFila: 'dim', cancelada: 'active' },
			edges: { call: 'flow', promote: 'static', cancelConfirmed: 'static', cancelWaiting: 'static' },
			messages: [msg('call', 'promover()', 'promover()', 0), msg('call', 'TransicaoInvalida', 'TransicaoInvalida', 1, true)],
			code: { theory: [29, 30, 31, 33] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: SessionService.java lines 130-154, cancelEnrollment up to the promotion. Relative line =
// file line - 129: 1 signature, 2 load, 4-6 owner check, 8-10 the status guard that throws
// InvalidEnrollmentStatusException, 12 previousStatus, 14-15 CANCELLED, 17 waitlist,
// 19-24 the first in line becomes CONFIRMED and gets SPOT_PROMOTED, 25 closing brace.
const project: Diagram = {
	viewBox: [720, 480],
	nodes: [
		{ id: 'student', label: L('Bia', 'Bia'), sublabel: L('aluna', 'student'), x: 20, y: 60, w: 190, h: 64, kind: 'client' },
		{ id: 'service', label: L('SessionService', 'SessionService'), sublabel: L('cancelEnrollment', 'cancelEnrollment'), x: 20, y: 300, w: 190, h: 72, kind: 'service' },
		state('confirmed', 'CONFIRMED', ['tem a vaga', 'has a spot'], 270, 40, 'object'),
		state('waitlisted', 'WAITLISTED', ['na fila', 'in the queue'], 270, 330, 'object'),
		state('cancelled', 'CANCELLED', ['fim da linha', 'end of the line'], 510, 185, 'object'),
		{ id: 'rejected', label: L('REJECTED', 'REJECTED'), sublabel: L('nada grava', 'never stored'), x: 510, y: 360, w: 190, h: 72, kind: 'object' },
	],
	edges: [
		{ id: 'request', from: 'student', to: 'service' },
		{ id: 'promote', from: 'waitlisted', to: 'confirmed' },
		{ id: 'cancelConfirmed', from: 'confirmed', to: 'cancelled' },
		{ id: 'cancelWaiting', from: 'waitlisted', to: 'cancelled' },
	],
	tokens: [
		{ id: 'bia', label: L('Bia', 'Bia') },
		{ id: 'caio', label: L('Caio', 'Caio') },
	],
	steps: [
		{
			title: L('A matrícula da Bia está confirmada', "Bia's enrollment is confirmed"),
			text: L(
				'Agora no meu sistema de monitorias. Quando a Bia se inscreveu, ainda havia vaga e enroll() gravou CONFIRMED; o Caio chegou com a sessão cheia e ficou WAITLISTED, na posição 1. O status é um enum na entidade Enrollment. A Bia pede PATCH /enrollments/{id}/cancel, e o trecho começa em cancelEnrollment.',
				'Now in my tutoring management system. When Bia signed up there was still a spot, so enroll() stored CONFIRMED; Caio arrived with the session full and became WAITLISTED, at position 1. The status is an enum on the Enrollment entity. Bia sends PATCH /enrollments/{id}/cancel, and the snippet starts at cancelEnrollment.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'active', waitlisted: 'done' },
			edges: { request: 'flow', promote: 'static' },
			messages: [msg('request', 'PATCH /cancel', 'PATCH /cancel', 0)],
			tokens: { bia: { at: 'confirmed' }, caio: { at: 'waitlisted' } },
			code: { mine: [1, 2] },
		},
		{
			title: L('Um if diz de onde dá para cancelar', 'An if says where you can cancel from'),
			text: L(
				'Depois de conferir que a matrícula é dela, o service olha o status. Só CONFIRMED e WAITLISTED podem ir para CANCELLED; qualquer outro valor lança InvalidEnrollmentStatusException. As duas setas para CANCELLED são as únicas transições que esse if permite; a promoção vem logo depois.',
				'After checking the enrollment is hers, the service looks at the status. Only CONFIRMED and WAITLISTED may go to CANCELLED; any other value throws InvalidEnrollmentStatusException. The two arrows into CANCELLED are the only transitions this guard allows; the promotion comes next.',
			),
			nodes: { student: 'done', service: 'active', confirmed: 'active', waitlisted: 'done', cancelled: 'done' },
			edges: { request: 'static', promote: 'static', cancelConfirmed: 'static', cancelWaiting: 'static' },
			code: { mine: [4, 8, 9, 10] },
		},
		{
			title: L('O status muda para CANCELLED', 'The status changes to CANCELLED'),
			text: L(
				'O service guarda o status anterior, porque vai precisar dele logo abaixo, e troca o da Bia para CANCELLED. A posição na fila vira null: só quem está WAITLISTED tem posição.',
				"The service keeps the previous status, because it needs it a few lines down, and switches Bia's to CANCELLED. Her queue position becomes null: only WAITLISTED enrollments have one.",
			),
			nodes: { student: 'done', service: 'active', confirmed: 'done', waitlisted: 'done', cancelled: 'active' },
			edges: { request: 'static', promote: 'static', cancelConfirmed: 'flow', cancelWaiting: 'static' },
			tokens: { bia: { at: 'cancelled' } },
			code: { mine: [12, 14, 15] },
		},
		{
			title: L('O Caio sobe da fila', 'Caio moves up from the queue'),
			text: L(
				'Como a Bia era CONFIRMED e a fila não está vazia, uma vaga abriu: o primeiro da fila vira CONFIRMED, perde a posição e recebe uma notificação SPOT_PROMOTED. É a segunda transição, WAITLISTED para CONFIRMED, escrita como mais um if.',
				'Since Bia was CONFIRMED and the queue is not empty, a spot opened: the first in line becomes CONFIRMED, loses his position and gets a SPOT_PROMOTED notification. That is the second transition, WAITLISTED to CONFIRMED, written as one more if.',
			),
			nodes: { student: 'done', service: 'active', confirmed: 'active', waitlisted: 'done', cancelled: 'done' },
			edges: { request: 'static', promote: 'flow', cancelConfirmed: 'static', cancelWaiting: 'static' },
			tokens: { caio: { at: 'confirmed' } },
			code: { mine: [17, 19, 20, 21, 22, 23, 24] },
		},
		{
			title: L('Cancelar de novo dá 409', 'Cancelling again gets a 409'),
			text: L(
				'A Bia clica em cancelar outra vez, numa aba antiga. Agora o status é CANCELLED, que não está na lista do if: o service lança InvalidEnrollmentStatusException, e o GlobalExceptionHandler responde 409 Conflict. Nada é salvo e ninguém é notificado.',
				'Bia clicks cancel again, in an old tab. Now the status is CANCELLED, which is not in the if: the service throws InvalidEnrollmentStatusException, and GlobalExceptionHandler answers 409 Conflict. Nothing is saved and nobody is notified.',
			),
			nodes: { student: 'active', service: 'active', confirmed: 'dim', waitlisted: 'dim', cancelled: 'active' },
			edges: { request: 'flow', promote: 'static', cancelConfirmed: 'static', cancelWaiting: 'static' },
			messages: [msg('request', 'PATCH /cancel', 'PATCH /cancel', 0), msg('request', '409 Conflict', '409 Conflict', 1, true)],
			code: { mine: [8, 9, 10] },
		},
		{
			title: L('Quando os ifs bastam, e quando não', 'When the ifs are enough, and when not'),
			text: L(
				'Com três estados em uso e uma só ação do aluno que muda o status, o if cabe numa tela e está testado. REJECTED existe no enum, mas nada grava esse valor. Se cada status ganhasse ações próprias, como rejeitar ou marcar presença, o mesmo if se repetiria em cada método, e aí classes de estado pagariam a conta.',
				'With three states in use and a single student action that changes the status, the if fits on one screen and is tested. REJECTED is in the enum, but nothing ever stores it. If each status gained its own actions, like rejecting or marking attendance, the same if would repeat in every method, and then state classes would pay for themselves.',
			),
			nodes: { student: 'dim', service: 'active', confirmed: 'active', waitlisted: 'active', cancelled: 'active', rejected: 'dim' },
			edges: { request: 'static', promote: 'static', cancelConfirmed: 'static', cancelWaiting: 'static' },
			code: { mine: [8, 14, 21] },
		},
	],
	code: {
		mine: {
			repo: 'tutoring-management-system',
			commit: '3741dafc97d4d08a3414ac9a6a94ebd6c26bf95d',
			path: 'src/main/java/com/joaoguilherme/tutoringmanagementsystem/service/SessionService.java',
			lines: [130, 154],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
