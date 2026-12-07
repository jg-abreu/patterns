import type { Diagram, PageDiagrams } from '../../../lib/diagram/types.ts';

// Story: four friends closing the tab at a bar. The commented-out fechar() on top is the naive
// version (steps 2-3), a switch over the split mode; the rest is the Strategy. Values in cents.
const theory = `// naive fechar(): one switch for every way to split
// Map<String, Long> fechar(String modo) {
//     return switch (modo) {
//         case "igual" -> dividirIgual();
//         case "consumo" -> dividirPorConsumo();
//         default -> throw new IllegalArgumentException(modo);
//     };
// }

interface RegraDeDivisao {
    Map<String, Long> dividir(Comanda comanda);
}

class DivisaoIgual implements RegraDeDivisao {
    public Map<String, Long> dividir(Comanda c) {
        long parte = c.totalCentavos() / c.pessoas().size();
        Map<String, Long> contas = new LinkedHashMap<>();
        for (String p : c.pessoas()) contas.put(p, parte);
        return contas;
    }
}

class PorConsumo implements RegraDeDivisao {
    public Map<String, Long> dividir(Comanda c) {
        return c.consumoPorPessoa();
    }
}

class AniversarianteNaoPaga implements RegraDeDivisao {
    private final String aniversariante;

    AniversarianteNaoPaga(String aniversariante) {
        this.aniversariante = aniversariante;
    }

    public Map<String, Long> dividir(Comanda c) {
        List<String> pagantes = new ArrayList<>(c.pessoas());
        pagantes.remove(aniversariante);
        long parte = c.totalCentavos() / pagantes.size();
        Map<String, Long> contas = new LinkedHashMap<>();
        for (String p : pagantes) contas.put(p, parte);
        contas.put(aniversariante, 0L);
        return contas;
    }
}

class Conta {
    private final Comanda comanda;
    private RegraDeDivisao regra;

    Conta(Comanda comanda, RegraDeDivisao regra) {
        this.comanda = comanda;
        this.regra = regra;
    }

    void trocarRegra(RegraDeDivisao nova) { this.regra = nova; }

    Map<String, Long> fechar() {
        return regra.dividir(comanda);
    }
}
`;

const L = (pt: string, en: string) => ({ pt, en });
const msg = (edge: string, pt: string, en = pt, wave = 0, reverse = false) =>
	reverse ? { edge, label: L(pt, en), wave, reverse } : { edge, label: L(pt, en), wave };
const rule = (id: string, name: string, sublabel: { pt: string; en: string }, y: number) => ({
	id,
	label: L(name, name),
	sublabel,
	x: 410,
	y,
	w: 210,
	h: 64,
	kind: 'class' as const,
});

// The table on the left, Conta in the middle and the split rules in a column on the right. The
// rules only exist from step 4 on: before that, the splitting lives inside Conta's switch.
const story: Diagram = {
	viewBox: [640, 440],
	nodes: [
		{ id: 'table', label: L('Mesa 7', 'Table 7'), sublabel: L('4 amigos', '4 friends'), x: 20, y: 188, w: 150, h: 64, kind: 'client' },
		{
			id: 'bill',
			label: L('Conta', 'Conta'),
			sublabel: L('total: R$ 240', 'total: R$ 240'),
			x: 210,
			y: 178,
			w: 160,
			h: 84,
			kind: 'class',
		},
		rule('equal', 'DivisaoIgual', L('total ÷ pessoas', 'total ÷ people'), 50),
		rule('consumption', 'PorConsumo', L('cada um o seu', 'each their own'), 188),
		rule('birthday', 'AniversarianteNaoPaga', L('regra nova', 'new rule'), 326),
	],
	edges: [
		{ id: 'close', from: 'table', to: 'bill' },
		{ id: 'useEqual', from: 'bill', to: 'equal' },
		{ id: 'useConsumption', from: 'bill', to: 'consumption' },
		{ id: 'useBirthday', from: 'bill', to: 'birthday' },
	],
	steps: [
		{
			title: L('A conta da mesa 7', 'The bill at table 7'),
			text: L(
				'Sexta à noite, quatro amigos num bar: Carla, Davi, Edu e Lia. A comanda deu R$ 240, e cada vez que a turma sai ela divide de um jeito: às vezes igual para todos, às vezes cada um paga o que pediu.',
				'Friday night, four friends at a bar: Carla, Davi, Edu and Lia. The tab comes to R$ 240, and every time the group goes out they split it differently: sometimes evenly, sometimes everyone pays for what they ordered.',
			),
			nodes: { table: 'active', bill: 'active' },
			edges: { close: 'flow' },
			messages: [msg('close', 'fechar("igual")', 'fechar("igual")', 0), msg('close', 'R$ 60 cada', 'R$ 60 each', 1, true)],
			code: { theory: [2, 3, 4] },
		},
		{
			title: L('Um switch dentro da Conta', 'A switch inside Conta'),
			text: L(
				'O jeito direto é fechar() receber o modo e escolher com um switch. Hoje a Lia pediu só um suco e quer pagar o que consumiu: o case "consumo" resolve, e a conta sai 80, 50, 70 e 40.',
				'The direct way is for fechar() to take the mode and pick with a switch. Tonight Lia only had a juice and wants to pay for what she had: the "consumo" case handles it, and the bill comes out as 80, 50, 70 and 40.',
			),
			nodes: { table: 'active', bill: 'active' },
			edges: { close: 'flow' },
			labels: { bill: L('switch (modo)', 'switch (modo)') },
			messages: [
				msg('close', 'fechar("consumo")', 'fechar("consumo")', 0),
				msg('close', '80 · 50 · 70 · 40', '80 · 50 · 70 · 40', 1, true),
			],
			code: { theory: [2, 3, 5] },
		},
		{
			title: L('É aniversário da Lia', "It is Lia's birthday"),
			text: L(
				'No mês seguinte é aniversário da Lia, e a turma quer que ela não pague. O switch não conhece esse modo e estoura. Para aceitar, alguém tem que abrir a Conta e enfiar mais um case, com a conta inteira dele, numa classe que já funcionava.',
				"The next month it is Lia's birthday, and the group wants her to pay nothing. The switch does not know that mode and blows up. To support it, someone has to open Conta and squeeze in one more case, with its whole calculation, into a class that already worked.",
			),
			nodes: { table: 'active', bill: 'active' },
			edges: { close: 'flow' },
			labels: { bill: L('mais um case?', 'one more case?') },
			messages: [
				msg('close', 'fechar("aniversario")', 'fechar("aniversario")', 0),
				msg('close', 'IllegalArgumentException', 'IllegalArgumentException', 1, true),
			],
			code: { theory: [6] },
		},
		{
			title: L('Cada jeito de dividir vira uma classe', 'Each way to split becomes a class'),
			text: L(
				'Com o Strategy, cada regra implementa RegraDeDivisao e a Conta guarda só uma referência a ela. fechar() não decide nada: chama regra.dividir(comanda) e devolve o resultado, seja qual for a regra.',
				'With Strategy, each rule implements RegraDeDivisao and Conta only holds a reference to one. fechar() decides nothing: it calls regra.dividir(comanda) and returns the result, whatever the rule is.',
			),
			nodes: { table: 'active', bill: 'active', equal: 'dim', consumption: 'done' },
			edges: { close: 'flow', useEqual: 'static', useConsumption: 'flow' },
			labels: { bill: L('regra: PorConsumo', 'regra: PorConsumo') },
			messages: [
				msg('close', 'fechar()', 'fechar()', 0),
				msg('useConsumption', 'dividir()', 'dividir()', 1),
				msg('useConsumption', '80 · 50 · 70 · 40', '80 · 50 · 70 · 40', 2, true),
			],
			code: { theory: [10, 11, 23, 49, 58, 59] },
		},
		{
			title: L('A regra nova entra sem mexer na Conta', 'The new rule joins without touching Conta'),
			text: L(
				'AniversarianteNaoPaga é só mais uma classe, e a mesa troca a regra antes de fechar. A Conta não muda uma linha. É como uma parafusadeira: o motor é o mesmo, você encaixa a ponta que o parafuso pede.',
				'AniversarianteNaoPaga is just one more class, and the table swaps the rule before closing. Conta does not change a line. It is like a power screwdriver: the motor stays the same, and you snap in the bit the screw calls for.',
			),
			nodes: { table: 'active', bill: 'active', equal: 'dim', consumption: 'dim', birthday: 'done' },
			edges: { close: 'flow', useEqual: 'static', useConsumption: 'static', useBirthday: 'flow' },
			labels: { bill: L('regra: Aniversariante…', 'regra: Aniversariante…'), birthday: L('Lia não paga', 'Lia pays nothing') },
			messages: [
				msg('close', 'trocarRegra()', 'trocarRegra()', 0),
				msg('useBirthday', 'dividir()', 'dividir()', 1),
				msg('useBirthday', '80 · 80 · 80 · 0', '80 · 80 · 80 · 0', 2, true),
			],
			code: { theory: [29, 38, 39, 42, 56] },
		},
	],
	code: { theory: { lang: 'java', source: theory } },
};

// Mine: AssistantService.java lines 18-41. Relative line = file line - 17:
// 1 the AssistantModel field, 3-6 the constructor, 16 the request JSON, 19 model.generate(...),
// 20-23 the catch that keeps provider errors from leaking, 24 its closing brace.
// The controller and the service on the left, the interface in the middle, the implementations
// in a column on the right: the real one (Gemini), the test mock, and a hypothetical one.
const project: Diagram = {
	viewBox: [760, 520],
	nodes: [
		{
			id: 'controller',
			label: L('AssistantController', 'AssistantController'),
			sublabel: L('POST …/messages', 'POST …/messages'),
			x: 20,
			y: 40,
			w: 200,
			h: 64,
			kind: 'service',
		},
		{
			id: 'service',
			label: L('AssistantService', 'AssistantService'),
			sublabel: L('answer()', 'answer()'),
			x: 20,
			y: 228,
			w: 200,
			h: 64,
			kind: 'service',
		},
		{
			id: 'model',
			label: L('AssistantModel', 'AssistantModel'),
			sublabel: L('interface', 'interface'),
			x: 300,
			y: 228,
			w: 170,
			h: 64,
			kind: 'class',
		},
		{
			id: 'gemini',
			label: L('GeminiAssistantModel', 'GeminiAssistantModel'),
			sublabel: L('@Component', '@Component'),
			x: 550,
			y: 40,
			w: 190,
			h: 64,
			kind: 'object',
		},
		{
			id: 'mock',
			label: L('mock(AssistantModel)', 'mock(AssistantModel)'),
			sublabel: L('só nos testes', 'tests only'),
			x: 550,
			y: 228,
			w: 190,
			h: 64,
			kind: 'object',
		},
		{
			id: 'other',
			label: L('OutroModelo', 'OtherModel'),
			sublabel: L('hipotético', 'hypothetical'),
			x: 550,
			y: 416,
			w: 190,
			h: 64,
			kind: 'object',
		},
	],
	edges: [
		{ id: 'ask', from: 'controller', to: 'service' },
		{ id: 'generate', from: 'service', to: 'model' },
		{ id: 'useGemini', from: 'model', to: 'gemini' },
		{ id: 'useMock', from: 'model', to: 'mock' },
		{ id: 'useOther', from: 'model', to: 'other' },
	],
	steps: [
		{
			title: L('O service recebe um AssistantModel', 'The service receives an AssistantModel'),
			text: L(
				'Agora num sistema de verdade: o assistente do meu portfólio, que responde perguntas sobre mim com um modelo de IA. O AssistantService não cria o modelo nem sabe qual é: recebe um AssistantModel no construtor e guarda num campo final.',
				'Now in a real system: the assistant in my portfolio, which answers questions about me with an AI model. AssistantService neither creates the model nor knows which one it is: it receives an AssistantModel in its constructor and keeps it in a final field.',
			),
			nodes: { controller: 'done', service: 'active', model: 'active' },
			edges: { ask: 'flow', generate: 'static' },
			messages: [msg('ask', 'answer(pergunta)', 'answer(question)', 0)],
			code: { mine: [1, 3, 4, 5, 6] },
		},
		{
			title: L('Uma interface de um método só', 'A one-method interface'),
			text: L(
				'AssistantModel tem um único método, generate(systemInstruction, requestJson), que devolve texto. O service monta o JSON com a pergunta e o idioma e chama generate. É tudo o que ele sabe do modelo.',
				'AssistantModel has a single method, generate(systemInstruction, requestJson), which returns text. The service builds the JSON with the question and the locale and calls generate. That is all it knows about the model.',
			),
			nodes: { service: 'active', model: 'active' },
			edges: { ask: 'static', generate: 'flow' },
			messages: [msg('generate', 'generate()', 'generate()', 0)],
			code: { mine: [16, 19] },
		},
		{
			title: L('O Gemini responde', 'Gemini answers'),
			text: L(
				'Em produção, a única implementação é o GeminiAssistantModel, um @Component que o Spring injeta no construtor. Ele chama a API do Google pedindo JSON num formato fixo, com 30 segundos de timeout, e devolve o texto. Para o service, é só uma String que volta de generate.',
				'In production the only implementation is GeminiAssistantModel, a @Component that Spring injects into the constructor. It calls the Google API asking for JSON in a fixed shape, with a 30-second timeout, and returns the text. To the service, it is just a String coming back from generate.',
			),
			nodes: { service: 'active', model: 'done', gemini: 'active' },
			edges: { generate: 'flow', useGemini: 'flow' },
			messages: [
				msg('generate', 'generate()', 'generate()', 0),
				msg('useGemini', 'generate()', 'generate()', 1),
				msg('useGemini', 'JSON', 'JSON', 2, true),
				msg('generate', 'JSON', 'JSON', 3, true),
			],
			code: { mine: [19] },
		},
		{
			title: L('Nos testes, um mock no lugar', 'In the tests, a mock takes its place'),
			text: L(
				'Os testes do service já trocam a estratégia: passam um mock(AssistantModel.class) no construtor, sem rede nem chave de API. Um deles faz o mock lançar uma exceção com detalhes do provedor, e o catch transforma isso em INTERNAL_ERROR sem vazar a mensagem.',
				"The service's tests already swap the strategy: they pass a mock(AssistantModel.class) to the constructor, with no network and no API key. One of them makes the mock throw an exception with provider details, and the catch turns it into INTERNAL_ERROR without leaking the message.",
			),
			nodes: { service: 'active', model: 'done', gemini: 'dim', mock: 'active' },
			edges: { generate: 'flow', useGemini: 'static', useMock: 'flow' },
			labels: { service: L('INTERNAL_ERROR', 'INTERNAL_ERROR') },
			messages: [
				msg('generate', 'generate()', 'generate()', 0),
				msg('useMock', 'generate()', 'generate()', 1),
				msg('useMock', 'IllegalStateException', 'IllegalStateException', 2, true),
			],
			code: { mine: [19, 20, 21, 22, 23] },
		},
		{
			title: L('Outro modelo, o mesmo service', 'Another model, the same service'),
			text: L(
				'O OutroModelo não existe no repositório; é hipotético. Para trocar de provedor, eu escreveria outra classe que implementa AssistantModel e deixaria só ela como bean (duas implementações ao mesmo tempo exigiriam @Primary ou um @Qualifier). O AssistantService não mudaria uma linha.',
				'OtherModel does not exist in the repository; it is hypothetical. To switch providers, I would write another class implementing AssistantModel and keep it as the only bean (two implementations at once would need @Primary or a @Qualifier). AssistantService would not change a line.',
			),
			nodes: { service: 'active', model: 'done', gemini: 'dim', mock: 'dim', other: 'active' },
			edges: { generate: 'flow', useGemini: 'static', useMock: 'static', useOther: 'flow' },
			labels: { service: L('sem mudanças', 'unchanged') },
			messages: [
				msg('generate', 'generate()', 'generate()', 0),
				msg('useOther', 'generate()', 'generate()', 1),
				msg('useOther', 'JSON', 'JSON', 2, true),
				msg('generate', 'JSON', 'JSON', 3, true),
			],
			code: { mine: [1, 3, 19] },
		},
	],
	code: {
		mine: {
			repo: 'portfolio',
			commit: '98e2ddbb47a6c31080db78c0a47aa60650588421',
			path: 'api/src/main/java/dev/joaoabreu/portfolioapi/assistant/AssistantService.java',
			lines: [18, 41],
			lang: 'java',
		},
	},
};

const page: PageDiagrams = { story, project };
export default page;
