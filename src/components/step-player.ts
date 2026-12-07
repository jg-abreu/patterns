// Browser side of StepPlayer.astro: keeps {index, tab} per player and, on every click, key or tab
// switch, recomputes the step with computeStepState (the same function the build used for the
// first step) and applies it as classes and text.
import { computeStepState, type CodeTab } from '../lib/diagram/step-state.ts';
import type { Diagram } from '../lib/diagram/types.ts';
import { isLocale, type Locale } from '../lib/i18n.ts';

const NODE_CLASSES = ['is-active', 'is-done', 'is-dim'];
const EDGE_CLASSES = ['is-static', 'is-flow'];

function setClass(el: Element, all: string[], state: string) {
	for (const c of all) el.classList.toggle(c, c === `is-${state}`);
}

/** Scrolls a long code pane (not the page) so the first highlighted line is visible. */
function reveal(pre: HTMLElement, line: HTMLElement | undefined) {
	if (!line || pre.scrollHeight <= pre.clientHeight) return;
	const top = line.offsetTop;
	if (top < pre.scrollTop || top + line.offsetHeight > pre.scrollTop + pre.clientHeight) {
		pre.scrollTop = Math.max(0, top - pre.clientHeight / 3);
	}
}

function setup(root: HTMLElement) {
	const source = root.querySelector('script[data-diagram]');
	const lang = root.dataset.locale;
	if (!source?.textContent || !isLocale(lang)) return;
	const locale: Locale = lang;
	const diagram = JSON.parse(source.textContent) as Diagram;
	const stepOf = root.dataset.stepOf ?? '{n}/{total}';
	const total = diagram.steps.length;

	const prev = root.querySelector<HTMLButtonElement>('[data-prev]')!;
	const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
	const count = root.querySelector<HTMLElement>('[data-count]')!;
	const title = root.querySelector<HTMLElement>('[data-title]')!;
	const text = root.querySelector<HTMLElement>('[data-text]')!;
	const dots = [...root.querySelectorAll<HTMLElement>('[data-dot]')];
	const nodes = [...root.querySelectorAll<SVGGElement>('[data-node]')];
	const edges = [...root.querySelectorAll<SVGGElement>('[data-edge]')];
	const labels = [...root.querySelectorAll<SVGTextElement>('[data-label]')];
	const edgeLabels = [...root.querySelectorAll<SVGTextElement>('[data-edge-label]')];
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
	const panes = [...root.querySelectorAll<HTMLElement>('[data-pane]')];

	let index = 0;
	let tab: CodeTab = 'theory';

	function render() {
		const s = computeStepState(diagram, index, locale, tab);
		for (const el of nodes) setClass(el, NODE_CLASSES, s.nodes[el.dataset.node!] ?? 'idle');
		for (const el of edges) setClass(el, EDGE_CLASSES, s.edges[el.dataset.edge!] ?? 'idle');
		for (const el of labels) el.textContent = s.nodeLabels[el.dataset.label!] ?? '';
		for (const el of edgeLabels) el.textContent = s.edgeLabels[el.dataset.edgeLabel!] ?? '';

		title.textContent = s.title;
		text.textContent = s.text;
		count.textContent = stepOf.replace('{n}', String(index + 1)).replace('{total}', String(total));
		dots.forEach((dot, i) => dot.classList.toggle('on', i <= index));

		// A button that just got disabled would drop focus to <body> and break the arrow keys.
		const lostFocus = (!s.canPrev && document.activeElement === prev) || (!s.canNext && document.activeElement === next);
		prev.disabled = !s.canPrev;
		next.disabled = !s.canNext;
		if (lostFocus) (s.canPrev ? prev : s.canNext ? next : root).focus();

		for (const b of tabs) b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
		for (const pane of panes) {
			const active = pane.dataset.pane === tab;
			pane.hidden = !active;
			if (!active) continue;
			const lines = [...pane.querySelectorAll<HTMLElement>('[data-line]')];
			for (const line of lines) line.classList.toggle('hl', s.lines.includes(Number(line.dataset.line)));
			const pre = pane.querySelector<HTMLElement>('pre');
			if (pre) reveal(pre, lines.find((l) => l.classList.contains('hl')));
		}
	}

	function go(to: number) {
		const clamped = Math.min(Math.max(to, 0), total - 1);
		if (clamped === index) return;
		index = clamped;
		render();
	}

	prev.addEventListener('click', () => go(index - 1));
	next.addEventListener('click', () => go(index + 1));
	for (const b of tabs) {
		b.addEventListener('click', () => {
			tab = b.dataset.tab === 'mine' ? 'mine' : 'theory';
			render(); // the step stays where it was
		});
	}
	root.addEventListener('keydown', (e) => {
		if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		if (e.key === 'ArrowLeft') go(index - 1);
		else if (e.key === 'ArrowRight') go(index + 1);
		else return;
		e.preventDefault();
	});

	// Enhanced: show the interactive parts, hide the no-JavaScript list.
	for (const el of root.querySelectorAll<HTMLElement>('[data-controls], [data-narration], [data-tabs]')) el.hidden = false;
	root.querySelector<HTMLElement>('[data-steps]')!.hidden = true;
	root.classList.add('is-enhanced');
	render();
}

for (const root of document.querySelectorAll<HTMLElement>('[data-step-player]')) setup(root);
