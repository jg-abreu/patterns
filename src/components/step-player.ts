// Browser side of StepPlayer.astro: keeps {index, tab, playing} per player and, on every click, key
// or tab switch, recomputes the step with computeStepState (the same function the build used for
// the first step) and applies it. Moving forward exactly one step (Next, →, ▶) also animates it
// through motion-player.ts; any other move applies the final state at once. Nodes and edges that
// have not entered the scene yet (spec 7.8 item 7) get `.is-hidden` from here only: the built HTML
// shows the whole diagram, so it reads fine without JavaScript.
import { tokenLayout } from '../lib/diagram/motion.ts';
import { computeStepState, type CodeTab, type StepState } from '../lib/diagram/step-state.ts';
import type { Diagram } from '../lib/diagram/types.ts';
import { isLocale, type Locale } from '../lib/i18n.ts';
import { drawEdges, moveTokens, playMessages, pulse, revealNodes, tweenLabel } from './motion-player.ts';

const NODE_CLASSES = ['is-active', 'is-done', 'is-dim'];
const EDGE_CLASSES = ['is-static', 'is-flow'];
/** Reading pause between steps while playing, after the step's messages arrive. */
const READ_MS = 2500;
/** Stage (side by side) from this width; below it the player stacks (same breakpoint as the CSS). */
const stage = matchMedia('(min-width: 760px)');
/** The diagram column stays within this share of the player's width... */
const DIAGRAM_MIN = 0.45;
const DIAGRAM_MAX = 0.7;
/** ...and always leaves the code column at least this many rem. */
const CODE_MIN_REM = 26;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function setClass(el: Element, all: string[], state: string) {
	for (const c of all) el.classList.toggle(c, c === `is-${state}`);
}

function setText(el: Element, value: string) {
	if (el.textContent !== value) el.textContent = value;
}

/**
 * Scrolls a code pane (not the page) so the highlighted lines are in view: the whole block,
 * centered, when it fits; otherwise its first line near the top.
 */
function reveal(pre: HTMLElement, lit: HTMLElement[]) {
	if (lit.length === 0 || pre.scrollHeight <= pre.clientHeight) return;
	const first = lit[0];
	const last = lit[lit.length - 1];
	const top = first.offsetTop;
	const bottom = last.offsetTop + last.offsetHeight;
	if (top >= pre.scrollTop && bottom <= pre.scrollTop + pre.clientHeight) return;
	const room = pre.clientHeight - (bottom - top);
	const target = room > 0 ? top - room / 2 : top - 8;
	pre.scrollTo({ top: Math.max(0, target), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
}

function setup(root: HTMLElement) {
	const source = root.querySelector('script[data-diagram]');
	const lang = root.dataset.locale;
	if (!source?.textContent || !isLocale(lang)) return;
	const locale: Locale = lang;
	const diagram = JSON.parse(source.textContent) as Diagram;
	const stepOf = root.dataset.stepOf ?? '{n}/{total}';
	const total = diagram.steps.length;

	const svg = root.querySelector<SVGSVGElement>('svg.diagram')!;
	const prev = root.querySelector<HTMLButtonElement>('[data-prev]')!;
	const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
	const play = root.querySelector<HTMLButtonElement>('[data-play]')!;
	const count = root.querySelector<HTMLElement>('[data-count]')!;
	const title = root.querySelector<HTMLElement>('[data-title]')!;
	const text = root.querySelector<HTMLElement>('[data-text]')!;
	const dots = [...root.querySelectorAll<HTMLElement>('[data-dot]')];
	const nodes = new Map([...root.querySelectorAll<SVGGElement>('[data-node]')].map((el) => [el.dataset.node!, el]));
	const edges = new Map([...root.querySelectorAll<SVGGElement>('[data-edge]')].map((el) => [el.dataset.edge!, el]));
	const labels = [...root.querySelectorAll<SVGTextElement>('[data-label]')];
	const edgeLabels = [...root.querySelectorAll<SVGTextElement>('[data-edge-label]')];
	const tokens = [...root.querySelectorAll<SVGGElement>('[data-token]')];
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
	const panes = [...root.querySelectorAll<HTMLElement>('[data-pane]')];

	let index = 0;
	let tab: CodeTab = 'theory';
	let shown: StepState | null = null;
	let motion: AbortController | null = null;
	let playing = false;
	let playRun = 0;

	/** Shows exactly the nodes and edges that have entered the scene in `s`, at once. */
	function applyVisibility(s: StepState) {
		for (const [id, el] of nodes) el.classList.toggle('is-hidden', !s.visible.nodes[id]);
		for (const [id, el] of edges) el.classList.toggle('is-hidden', !s.visible.edges[id]);
	}

	/**
	 * Applies step `index`. With `animate` (and motion allowed): entering nodes fade in, then
	 * entering edges draw themselves, then messages travel, then labels count or fade, changed
	 * nodes pulse and tokens slide. Resolves when the messages have arrived (or at once). Any
	 * earlier animation is aborted first, which jumps it to its final state.
	 */
	function render(animate: boolean): Promise<void> {
		motion?.abort();
		const ctrl = new AbortController();
		motion = ctrl;
		const before = shown;
		const s = computeStepState(diagram, index, locale, tab);
		shown = s;
		const moving = animate && before !== null && !reducedMotion.matches;

		for (const [id, el] of nodes) setClass(el, NODE_CLASSES, s.nodes[id] ?? 'idle');
		for (const [id, el] of edges) setClass(el, EDGE_CLASSES, s.edges[id] ?? 'idle');
		for (const el of edgeLabels) setText(el, s.edgeLabels[el.dataset.edgeLabel!] ?? '');

		// Only real changes reach the aria-live region (a tab switch must not re-announce the step).
		setText(title, s.title);
		setText(text, s.text);
		setText(count, stepOf.replace('{n}', String(index + 1)).replace('{total}', String(total)));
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
			if (pre) reveal(pre, lines.filter((l) => l.classList.contains('hl')));
		}

		const layout = tokenLayout(diagram, s.tokens);
		if (!moving || !before) {
			applyVisibility(s);
			for (const el of labels) setText(el, s.nodeLabels[el.dataset.label!] ?? '');
			moveTokens(tokens, layout, { animate: false });
			return Promise.resolve();
		}

		// Entering elements stay hidden until their turn; everything else is shown or hidden now.
		const enteringNodes = new Set([...nodes.keys()].filter((id) => s.visible.nodes[id] && !before.visible.nodes[id]));
		const enteringEdges = new Set([...edges.keys()].filter((id) => s.visible.edges[id] && !before.visible.edges[id]));
		for (const [id, el] of nodes) if (!enteringNodes.has(id)) el.classList.toggle('is-hidden', !s.visible.nodes[id]);
		for (const [id, el] of edges) if (!enteringEdges.has(id)) el.classList.toggle('is-hidden', !s.visible.edges[id]);
		// Abort (rapid click, tab switch, pause) leaves exactly this step's visibility. Registered
		// before the animations' own listeners, which then clear their inline styles.
		ctrl.signal.addEventListener('abort', () => applyVisibility(s));
		// An entering node shows its label for this step from the start (no tween, no pulse).
		for (const el of labels) if (enteringNodes.has(el.dataset.label!)) setText(el, s.nodeLabels[el.dataset.label!] ?? '');

		const arrived = revealNodes([...enteringNodes].map((id) => nodes.get(id)!), ctrl.signal)
			.then(() => drawEdges([...enteringEdges].map((id) => edges.get(id)!), ctrl.signal))
			.then(() => playMessages(root, svg, s.messages, { reduced: false, signal: ctrl.signal }));
		void arrived.then(() => {
			if (ctrl.signal.aborted) return;
			// A node pulses when its label changes or it just became active.
			const changed = new Set<string>();
			for (const el of labels) {
				const id = el.dataset.label!;
				if (enteringNodes.has(id)) continue; // already written before it faded in
				const from = before.nodeLabels[id] ?? '';
				const to = s.nodeLabels[id] ?? '';
				void tweenLabel(el, from, to, false, ctrl.signal);
				if (from !== to) changed.add(id);
			}
			for (const id of nodes.keys()) if (s.nodes[id] === 'active' && before.nodes[id] !== 'active') changed.add(id);
			for (const id of enteringNodes) changed.delete(id); // a node that just entered does not pulse
			for (const id of changed) pulse(nodes.get(id)!);
			moveTokens(tokens, layout, { animate: true });
		});
		// Labels and tokens must be right even if this is aborted before the messages arrive (a
		// later render, if that is what aborted, then applies its own state on top).
		ctrl.signal.addEventListener('abort', () => {
			for (const el of labels) setText(el, s.nodeLabels[el.dataset.label!] ?? '');
			moveTokens(tokens, layout, { animate: false });
		});
		return arrived;
	}

	function go(to: number): Promise<void> {
		const clamped = Math.min(Math.max(to, 0), total - 1);
		if (clamped === index) return Promise.resolve();
		const forwardOne = clamped === index + 1;
		index = clamped;
		return render(forwardOne);
	}

	function setPlaying(on: boolean) {
		if (playing === on) return;
		playing = on;
		playRun += 1;
		play.setAttribute('aria-pressed', String(on));
		setText(play, on ? play.dataset.pauseLabel! : play.dataset.playLabel!);
	}

	const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

	async function autoplay() {
		const run = playRun;
		const still = () => playing && run === playRun;
		if (index >= total - 1) {
			await go(0); // from the end, ▶ starts over
			await wait(READ_MS);
		}
		while (still() && index < total - 1) {
			await go(index + 1);
			if (!still() || index >= total - 1) break;
			await wait(READ_MS);
		}
		if (run === playRun) setPlaying(false);
	}

	/** Pauses ▶; a step entrance in progress snaps to its final state, like the other controls. */
	const stop = () => {
		if (playing) motion?.abort();
		setPlaying(false);
	};

	play.addEventListener('click', () => {
		if (playing) stop();
		else {
			setPlaying(true);
			void autoplay();
		}
	});
	prev.addEventListener('click', () => {
		stop();
		void go(index - 1);
	});
	next.addEventListener('click', () => {
		stop();
		void go(index + 1);
	});
	for (const b of tabs) {
		b.addEventListener('click', () => {
			stop();
			tab = b.dataset.tab === 'mine' ? 'mine' : 'theory';
			void render(false); // the step stays where it was
		});
	}
	// Any other click in the player (the diagram, the code) also pauses.
	root.addEventListener('pointerdown', (e) => {
		if (!(e.target instanceof Element && e.target.closest('[data-play]'))) stop();
	});
	root.addEventListener('keydown', (e) => {
		const target = e.target instanceof Element ? e.target : null;
		const onPlay = target?.closest('[data-play]') && (e.key === 'Enter' || e.key === ' ');
		if (!onPlay && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) stop();
		if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		// Inside the code pane the arrows scroll it sideways.
		if (target?.closest('pre')) return;
		if (e.key === 'ArrowLeft') void go(index - 1);
		else if (e.key === 'ArrowRight') void go(index + 1);
		else return;
		e.preventDefault();
	});

	// Enhanced: show the interactive parts, hide the no-JavaScript list.
	for (const el of root.querySelectorAll<HTMLElement>('[data-controls], [data-narration], [data-tabs]')) el.hidden = false;
	root.querySelector<HTMLElement>('[data-steps]')!.hidden = true;
	root.classList.add('is-enhanced');
	void render(false);

	// Stage: the diagram column is as wide as the diagram needs to fill the column's height (its
	// aspect ratio), within [DIAGRAM_MIN, DIAGRAM_MAX] of the width; the code gets the rest. The
	// panel only shows margins when that clamp applies. Stacked, the CSS grid is left alone.
	const canvas = root.querySelector<HTMLElement>('.canvas')!;
	const controls = root.querySelector<HTMLElement>('[data-controls]')!;
	const [vbW, vbH] = diagram.viewBox;
	const px = (v: string) => parseFloat(v) || 0;
	const fit = () => {
		if (!stage.matches) {
			root.style.gridTemplateColumns = '';
			return;
		}
		const box = getComputedStyle(svg);
		const padX = px(box.paddingLeft) + px(box.paddingRight) + px(box.borderLeftWidth) + px(box.borderRightWidth);
		const padY = px(box.paddingTop) + px(box.paddingBottom) + px(box.borderTopWidth) + px(box.borderBottomWidth);
		const height = root.clientHeight - controls.offsetHeight - px(getComputedStyle(canvas).rowGap) - padY;
		const total = root.clientWidth;
		const codeMin = CODE_MIN_REM * px(getComputedStyle(document.documentElement).fontSize);
		const max = Math.min(DIAGRAM_MAX * total, total - px(getComputedStyle(root).columnGap) - codeMin);
		const width = Math.max(DIAGRAM_MIN * total, Math.min((height * vbW) / vbH + padX, max));
		const columns = `${Math.round(width)}px minmax(0, 1fr)`;
		if (root.style.gridTemplateColumns !== columns) root.style.gridTemplateColumns = columns;
	};
	const observer = new ResizeObserver(fit);
	observer.observe(root);
	observer.observe(controls); // the controls may wrap when the column narrows
	stage.addEventListener('change', fit);
	fit();
}

for (const root of document.querySelectorAll<HTMLElement>('[data-step-player]')) setup(root);
