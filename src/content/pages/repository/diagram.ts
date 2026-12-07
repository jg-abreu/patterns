import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: a vet clinic where the front desk screen and the nightly SMS reminder both need the
// pets whose vaccine is due. The commented-out callers on top are the naive version, each with
// its own SQL (steps 1-3); the rest is the Repository version.
const theory = `// naive: each caller writes its own SQL
// class TelaRecepcao {
//     List<Pet> vacinasDaSemana(LocalDate sexta) {
//         return jdbc.query("SELECT * FROM pet WHERE proxima_vacina <= ? AND NOT transferido", mapper, sexta);
//     }
// }
// class LembreteSms {
//     void rodar(LocalDate sexta) {
//         jdbc.query("SELECT * FROM pet WHERE proxima_vacina <= ?", mapper, sexta)
//             .forEach(this::enviar);
//     }
// }

record Pet(long id, String nome, String telefoneTutor, LocalDate proximaVacina) {}

interface PetRepository {
    List<Pet> vacinaVencendoAte(LocalDate data);
}

class JdbcPetRepository implements PetRepository {
    private final JdbcTemplate jdbc;

    JdbcPetRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<Pet> vacinaVencendoAte(LocalDate data) {
        return jdbc.query("""
                SELECT id, nome, telefone_tutor, proxima_vacina FROM pet
                WHERE proxima_vacina <= ? AND NOT transferido
                ORDER BY proxima_vacina""",
                (rs, i) -> new Pet(rs.getLong("id"), rs.getString("nome"),
                        rs.getString("telefone_tutor"), rs.getObject("proxima_vacina", LocalDate.class)),
                data);
    }
}

class TelaRecepcao {
    private final PetRepository pets;

    TelaRecepcao(PetRepository pets) { this.pets = pets; }

    List<Pet> vacinasDaSemana(LocalDate sexta) {
        return pets.vacinaVencendoAte(sexta);
    }
}

class LembreteSms {
    private final PetRepository pets;
    private final Sms sms;

    LembreteSms(PetRepository pets, Sms sms) {
        this.pets = pets;
        this.sms = sms;
    }

    void rodar(LocalDate sexta) {
        for (Pet p : pets.vacinaVencendoAte(sexta)) {
            sms.enviar(p.telefoneTutor(), p.nome() + " tem vacina até " + p.proximaVacina());
        }
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };

// The two callers on the left, the database on the right, and the repository between them. The
// naive direct arrows (callers to database) pass above and below the repository box.
const story: Diagram = {
	viewBox: [720, 480],
	nodes: [
		{ id: 'recepcao', label: L('Recepção', 'Front desk'), sublabel: L('vacinas da semana', "this week's vaccines"), x: 20, y: 50, w: 190, h: 64, kind: 'client' },
		{ id: 'lembrete', label: L('Lembrete SMS', 'SMS reminder'), sublabel: L('roda às 20h', 'runs at 8 p.m.'), x: 20, y: 366, w: 190, h: 64, kind: 'service' },
		{ id: 'repo', label: L('PetRepository', 'PetRepository'), sublabel: L('vacinaVencendoAte', 'vacinaVencendoAte'), x: 265, y: 204, w: 200, h: 72, kind: 'class' },
		{ id: 'banco', label: L('Banco', 'Database'), sublabel: L('tabela pet', 'pet table'), x: 520, y: 200, w: 180, h: 80, kind: 'db' },
	],
	edges: [
		{ id: 'sqlRecepcao', from: 'recepcao', to: 'banco' },
		{ id: 'sqlLembrete', from: 'lembrete', to: 'banco' },
		{ id: 'askRecepcao', from: 'recepcao', to: 'repo' },
		{ id: 'askLembrete', from: 'lembrete', to: 'repo' },
		{ id: 'query', from: 'repo', to: 'banco' },
	],
	steps: [
		{
			title: L('A recepção quer as vacinas da semana', 'The front desk wants this week’s vaccines'),
			text: L(
				'Uma clínica veterinária abre a semana com uma lista: os pets com vacina vencendo até sexta. A tela da recepção busca isso direto no banco, com um SQL escrito ali mesmo.',
				'A vet clinic starts the week with a list: the pets whose vaccine is due by Friday. The front desk screen fetches it straight from the database, with SQL written right there.',
			),
			nodes: { recepcao: 'active', banco: 'active' },
			edges: { sqlRecepcao: 'flow' },
			messages: [msg('sqlRecepcao', 'SELECT … pet', 'SELECT … pet', 0)],
			code: { theory: [2, 3, 4, 5] },
		},
		{
			title: L('O lembrete copia a consulta', 'The reminder copies the query'),
			text: L(
				'Depois chega o lembrete por SMS, que roda toda noite e avisa os tutores. Ele precisa da mesma lista e ganha o seu próprio SQL, copiado da recepção. Agora a mesma pergunta mora em dois lugares.',
				'Then comes the SMS reminder, which runs every night and texts the owners. It needs the same list and gets its own SQL, copied from the front desk. The same question now lives in two places.',
			),
			nodes: { recepcao: 'done', lembrete: 'active', banco: 'active' },
			edges: { sqlRecepcao: 'static', sqlLembrete: 'flow' },
			messages: [msg('sqlLembrete', 'SELECT … pet', 'SELECT … pet', 0)],
			code: { theory: [7, 8, 9, 10] },
		},
		{
			title: L('Uma coluna nova, um SQL esquecido', 'A new column, a forgotten query'),
			text: L(
				'A clínica passa a marcar os pets transferidos para outra clínica. Quem mexeu na recepção pôs AND NOT transferido no SQL dela; o do lembrete ficou como estava. Na mesma noite, a tutora do Thor, que já mudou de clínica, recebe um SMS de vacina.',
				"The clinic starts flagging pets transferred to another clinic. Whoever touched the front desk added AND NOT transferido to its SQL; the reminder's stayed as it was. That same night, Thor's owner, who already switched clinics, gets a vaccine text.",
			),
			nodes: { recepcao: 'done', lembrete: 'active', banco: 'done' },
			edges: { sqlRecepcao: 'static', sqlLembrete: 'flow' },
			labels: { lembrete: L('SMS para o Thor?!', 'texts Thor?!') },
			messages: [msg('sqlLembrete', 'sem transferido', 'no transferido', 0)],
			code: { theory: [4, 9] },
		},
		{
			title: L('Uma pergunta com nome de negócio', 'A question with a business name'),
			text: L(
				'Com o Repository, a pergunta vira um método: vacinaVencendoAte(sexta). A recepção e o lembrete pedem a lista ao PetRepository, e só a implementação JDBC sabe o SQL, com o filtro de transferidos escrito uma vez.',
				'With Repository, the question becomes a method: vacinaVencendoAte(friday). The front desk and the reminder ask PetRepository for the list, and only the JDBC implementation knows the SQL, with the transfer filter written once.',
			),
			nodes: { recepcao: 'active', lembrete: 'active', repo: 'active', banco: 'active' },
			edges: { askRecepcao: 'flow', askLembrete: 'flow', query: 'flow' },
			labels: { lembrete: L('sem SQL próprio', 'no SQL of its own') },
			messages: [
				msg('askRecepcao', 'vacinaVencendoAte', 'vacinaVencendoAte', 0),
				msg('askLembrete', 'vacinaVencendoAte', 'vacinaVencendoAte', 1),
				msg('query', 'NOT transferido', 'NOT transferido', 2),
			],
			code: { theory: [16, 17, 18, 20, 25, 26, 27, 28, 29] },
		},
		{
			title: L('Quem pergunta recebe pets, não linhas', 'Callers get pets, not rows'),
			text: L(
				'O repositório devolve uma List<Pet>, e os dois chamadores nunca veem coluna nem SQL. É como o balcão de uma farmácia: você pede "o genérico para dor de cabeça", e se o estoque nos fundos for reorganizado, o seu pedido continua igual.',
				'The repository returns a List<Pet>, and the two callers never see a column or SQL. It is like a pharmacy counter: you ask for "the generic for a headache", and if the stockroom in the back is rearranged, your request stays the same.',
			),
			nodes: { recepcao: 'active', lembrete: 'active', repo: 'active', banco: 'done' },
			edges: { askRecepcao: 'flow', askLembrete: 'flow', query: 'static' },
			labels: { lembrete: L('só pets ativos', 'active pets only') },
			messages: [
				msg('askRecepcao', 'List<Pet>', 'List<Pet>', 0, true),
				msg('askLembrete', 'List<Pet>', 'List<Pet>', 1, true),
			],
			code: { theory: [14, 17, 30, 31, 42, 56, 57] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: EnrollmentRepository.java lines 12-25, the whole interface. Relative line = file line - 11:
// 1 extends JpaRepository<Enrollment, UUID>, 3 existsBySessionAndStudentAndStatusIn,
// 5 countBySessionAndStatus, 7 findBySessionAndStatusOrderByQueuePositionAsc, 9 findBySession,
// 11 findByStudentOrderByCreatedAtDesc, 13 findBySessionAndStatusIn, 14 closing brace.
const project: Diagram = {
	viewBox: [720, 480],
	nodes: [
		{ id: 'student', label: L('Davi', 'Davi'), sublabel: L('aluno', 'student'), x: 20, y: 40, w: 190, h: 64, kind: 'client' },
		{ id: 'controller', label: L('EnrollmentController', 'EnrollmentController'), sublabel: L('GET /enrollments', 'GET /enrollments'), x: 255, y: 36, w: 210, h: 72, kind: 'class' },
		{ id: 'dto', label: L('EnrollmentResponse', 'EnrollmentResponse'), sublabel: L('record, sem senha', 'record, no password'), x: 510, y: 36, w: 190, h: 72, kind: 'object' },
		{ id: 'service', label: L('SessionService', 'SessionService'), sublabel: L('listUserEnrollments', 'listUserEnrollments'), x: 255, y: 204, w: 210, h: 72, kind: 'service' },
		{ id: 'repo', label: L('EnrollmentRepository', 'EnrollmentRepository'), sublabel: L('interface, sem corpo', 'interface, no body'), x: 255, y: 372, w: 210, h: 72, kind: 'class' },
		{ id: 'db', label: L('PostgreSQL', 'PostgreSQL'), sublabel: L('tabela enrollment', 'enrollment table'), x: 510, y: 368, w: 190, h: 80, kind: 'db' },
		{ id: 'test', label: L('SessionServiceTest', 'SessionServiceTest'), sublabel: L('@Mock, sem banco', '@Mock, no database'), x: 20, y: 372, w: 190, h: 72, kind: 'class' },
	],
	edges: [
		{ id: 'http', from: 'student', to: 'controller' },
		{ id: 'call', from: 'controller', to: 'service' },
		{ id: 'ask', from: 'service', to: 'repo' },
		{ id: 'sql', from: 'repo', to: 'db' },
		{ id: 'map', from: 'controller', to: 'dto' },
		{ id: 'mock', from: 'test', to: 'repo' },
	],
	steps: [
		{
			title: L('O Davi abre as matrículas dele', 'Davi opens his enrollments'),
			text: L(
				'Agora no meu sistema de monitorias. O Davi abre a lista das matrículas dele, e o front faz GET /enrollments. O controller chama SessionService.listUserEnrollments, e o service recebe no construtor um EnrollmentRepository: uma interface que estende JpaRepository<Enrollment, UUID>.',
				'Now in my tutoring management system. Davi opens the list of his enrollments, and the frontend sends GET /enrollments. The controller calls SessionService.listUserEnrollments, and the service gets an EnrollmentRepository in its constructor: an interface that extends JpaRepository<Enrollment, UUID>.',
			),
			nodes: { student: 'active', controller: 'active', service: 'active' },
			edges: { http: 'flow', call: 'flow' },
			messages: [msg('http', 'GET /enrollments', 'GET /enrollments', 0), msg('call', 'listUserEnrollments', 'listUserEnrollments', 1)],
			code: { mine: [1] },
		},
		{
			title: L('O service pede com o nome do negócio', 'The service asks in business terms'),
			text: L(
				'O service busca o User e pede findByStudentOrderByCreatedAtDesc(student): as matrículas desse aluno, da mais nova para a mais antiga. Ele não escreve SQL nem sabe em que tabela isso mora.',
				"The service loads the User and asks for findByStudentOrderByCreatedAtDesc(student): this student's enrollments, newest first. It writes no SQL and doesn't know which table they live in.",
			),
			nodes: { student: 'done', controller: 'done', service: 'active', repo: 'active' },
			edges: { http: 'static', call: 'static', ask: 'flow' },
			messages: [msg('ask', 'findByStudent…', 'findByStudent…', 0)],
			code: { mine: [11] },
		},
		{
			title: L('O Spring Data escreve a consulta', 'Spring Data writes the query'),
			text: L(
				'A interface não tem implementação no projeto. Na subida, o Spring Data cria um proxy e lê o nome do método: findBy Student, OrderBy CreatedAt Desc. Daí sai a consulta, que o Hibernate manda ao PostgreSQL filtrando por student_id e ordenando por created_at.',
				'The interface has no implementation in the project. At startup, Spring Data creates a proxy and parses the method name: findBy Student, OrderBy CreatedAt Desc. That becomes the query, which Hibernate sends to PostgreSQL filtering on student_id and sorting by created_at.',
			),
			nodes: { student: 'done', controller: 'done', service: 'done', repo: 'active', db: 'active' },
			edges: { http: 'static', call: 'static', ask: 'static', sql: 'flow' },
			labels: { repo: L('proxy do Spring Data', 'Spring Data proxy') },
			messages: [msg('sql', 'WHERE student_id = ?', 'WHERE student_id = ?', 0)],
			code: { mine: [1, 11] },
		},
		{
			title: L('Linhas voltam como entidades', 'Rows come back as entities'),
			text: L(
				'O banco devolve linhas, e o Hibernate monta objetos Enrollment, com a Session e o aluno carregados. O service recebe uma List<Enrollment> e a devolve ao controller do jeito que veio.',
				'The database returns rows, and Hibernate builds Enrollment objects, with their Session and student loaded. The service gets a List<Enrollment> and hands it to the controller as is.',
			),
			nodes: { student: 'done', controller: 'active', service: 'active', repo: 'active', db: 'done' },
			edges: { http: 'static', call: 'flow', ask: 'flow', sql: 'flow' },
			messages: [
				msg('sql', 'linhas', 'rows', 0, true),
				msg('ask', 'List<Enrollment>', 'List<Enrollment>', 1, true),
				msg('call', 'List<Enrollment>', 'List<Enrollment>', 2, true),
			],
			code: { mine: [11] },
		},
		{
			title: L('O controller entrega um DTO', 'The controller hands out a DTO'),
			text: L(
				'A entidade não vira JSON. O controller passa cada uma por EnrollmentResponse::from, um record com status, posição na fila, a sessão e um UserSummary do aluno, que só tem id e e-mail. O passwordHash do User fica para trás.',
				"The entity never becomes JSON. The controller runs each one through EnrollmentResponse::from, a record with the status, queue position, session and a UserSummary of the student, which only has id and email. The User's passwordHash stays behind.",
			),
			nodes: { student: 'active', controller: 'active', dto: 'active', service: 'done', repo: 'done', db: 'done' },
			edges: { http: 'flow', call: 'static', ask: 'static', sql: 'static', map: 'flow' },
			messages: [msg('map', 'from(enrollment)', 'from(enrollment)', 0), msg('http', 'JSON', 'JSON', 1, true)],
			code: {},
		},
		{
			title: L('Seis perguntas, nenhuma linha de SQL', 'Six questions, no line of SQL'),
			text: L(
				'O resto da interface segue a mesma ideia: existsBy… e countBy… no enroll, a fila ordenada no cancelEnrollment, findBySessionAndStatusIn quando a sessão é cancelada. findById e save vêm de JpaRepository. Nos testes, o SessionServiceTest troca o repositório por um @Mock e responde a esses mesmos nomes sem banco.',
				'The rest of the interface follows the same idea: existsBy… and countBy… in enroll, the ordered queue in cancelEnrollment, findBySessionAndStatusIn when a session is cancelled. findById and save come from JpaRepository. In tests, SessionServiceTest swaps the repository for a @Mock and answers those same names with no database.',
			),
			nodes: { student: 'dim', controller: 'dim', dto: 'dim', service: 'active', repo: 'active', db: 'done', test: 'active' },
			edges: { ask: 'static', sql: 'static', mock: 'flow' },
			messages: [msg('mock', 'when(…).thenReturn', 'when(…).thenReturn', 0)],
			code: { mine: [3, 5, 7, 9, 11, 13] },
		},
	],
	code: {
		mine: {
			repo: 'tutoring-management-system',
			commit: '3741dafc97d4d08a3414ac9a6a94ebd6c26bf95d',
			path: 'src/main/java/com/joaoguilherme/tutoringmanagementsystem/repository/EnrollmentRepository.java',
			lines: [12, 25],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
