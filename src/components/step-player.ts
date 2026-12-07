// Browser side of StepPlayer.astro: keeps {chapter, index, playing} per player and, on every click,
// key or chapter switch, recomputes the step with computeStepState (the same function the build
// used for the first step) and applies it to the active chapter's SVG and code pane. The two
// chapters (spec 4) read as one sequence: Next and ▶ go from the story's last step to the
// project's first, Previous goes back. Moving forward exactly one step (Next, →, ▶) animates it
// through motion-player.ts, and crossing into the project reveals its first step from an empty
// scene; any other move (Previous, the chapter selector) applies the final state at once. Nodes
// and edges that have not entered the scene yet (spec 7.8 item 7) get `.is-hidden` from here only:
// the built HTML shows every diagram whole, so it reads fine without JavaScript.
import { tokenLayout } from '../lib/diagram/motion.ts';
import { computeStepState, type CodeTab, type StepState } from '../lib/diagram/step-state.ts';
import type { Diagram, PageDiagrams } from '../lib/diagram/types.ts';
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
// preFit in StepPlayer.astro repeats fit() and these three numbers for the first paint: change both.
/** On the stage, the narration's reserved height stops at this share of the player's height. */
const NARRATION_MAX = 0.5;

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

/** One chapter's diagram and the DOM it drives. */
interface Chapter {
	key: string;
	label: string;
	diagram: Diagram;
	tab: CodeTab;
	total: number;
	el: HTMLElement;
	tabButton: HTMLButtonElement | null;
	svg: SVGSVGElement;
	nodes: Map<string, SVGGElement>;
	edges: Map<string, SVGGElement>;
	labels: SVGTextElement[];
	edgeLabels: SVGTextElement[];
	tokens: SVGGElement[];
	lines: HTMLElement[];
	pre: HTMLElement | null;
	dots: HTMLElement | null;
	/** What this chapter's SVG shows now (null until it is first rendered). */
	shown: StepState | null;
}

/** How a render reaches its step: at once, one step forward, or entering a chapter from nothing. */
type Mode = 'jump' | 'step' | 'enter';

function setup(root: HTMLElement) {
	const source = root.querySelector('script[data-diagrams]');
	const lang = root.dataset.locale;
	if (!source?.textContent || !isLocale(lang)) return;
	const locale: Locale = lang;
	const data = JSON.parse(source.textContent) as PageDiagrams;
	const stepOf = root.dataset.stepOf ?? '{n}/{total}';

	const chapters: Chapter[] = [];
	for (const [key, tab] of [
		['story', 'theory'],
		['project', 'mine'],
	] as const) {
		const el = root.querySelector<HTMLElement>(`[data-chapter="${key}"]`);
		if (!el) return;
		const q = <T extends Element>(sel: string) => [...el.querySelectorAll<T>(sel)];
		chapters.push({
			key,
			label: el.dataset.label ?? key,
			diagram: data[key],
			tab,
			total: data[key].steps.length,
			el,
			tabButton: root.querySelector<HTMLButtonElement>(`[data-chapter-tab="${key}"]`),
			svg: el.querySelector<SVGSVGElement>('svg.diagram')!,
			nodes: new Map(q<SVGGElement>('[data-node]').map((n) => [n.dataset.node!, n])),
			edges: new Map(q<SVGGElement>('[data-edge]').map((e) => [e.dataset.edge!, e])),
			labels: q<SVGTextElement>('[data-label]'),
			edgeLabels: q<SVGTextElement>('[data-edge-label]'),
			tokens: q<SVGGElement>('[data-token]'),
			lines: q<HTMLElement>('[data-pane] [data-line]'),
			pre: el.querySelector<HTMLElement>('[data-pane] pre'),
			dots: root.querySelector<HTMLElement>(`[data-dots="${key}"]`),
			shown: null,
		});
	}

	const prev = root.querySelector<HTMLButtonElement>('[data-prev]')!;
	const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
	const play = root.querySelector<HTMLButtonElement>('[data-play]')!;
	const playIcon = play.querySelector<HTMLElement>('[data-play-icon]')!;
	const playText = play.querySelector<HTMLElement>('[data-play-text]')!;
	const count = root.querySelector<HTMLElement>('[data-count]')!;
	const title = root.querySelector<HTMLElement>('[data-title]')!;
	const text = root.querySelector<HTMLElement>('[data-text]')!;
	const tablist = root.querySelector<HTMLElement>('[data-chapter-tabs]')!;
	const controls = root.querySelector<HTMLElement>('[data-controls]')!;

	let current = 0; // chapter
	let index = 0; // step inside the chapter
	let motion: AbortController | null = null;
	let playing = false;
	let playRun = 0;

	const atStart = () => current === 0 && index === 0;
	const atEnd = () => current === chapters.length - 1 && index === chapters[current].total - 1;

	/** Shows exactly the nodes and edges that have entered the scene in `s`, at once. */
	function applyVisibility(ch: Chapter, s: StepState) {
		for (const [id, el] of ch.nodes) el.classList.toggle('is-hidden', !s.visible.nodes[id]);
		for (const [id, el] of ch.edges) el.classList.toggle('is-hidden', !s.visible.edges[id]);
	}

	/** The active chapter on screen, its tab selected; the other one hidden. */
	function showChapter(ch: Chapter) {
		for (const c of chapters) {
			const active = c === ch;
			c.el.hidden = !active;
			if (c.dots) c.dots.hidden = !active;
			if (c.tabButton) {
				c.tabButton.setAttribute('aria-selected', String(active));
				c.tabButton.tabIndex = active ? 0 : -1;
			}
		}
	}

	/**
	 * Applies the current step. In 'step' and 'enter' mode (and with motion allowed): entering
	 * nodes fade in, then entering edges draw themselves, then messages travel, then labels count
	 * or fade, changed nodes pulse and tokens slide. 'enter' starts from an empty scene, so every
	 * element of the step enters. Resolves when the messages have arrived (or at once). Any earlier
	 * animation is aborted first, which jumps it to its final state.
	 */
	function render(mode: Mode): Promise<void> {
		motion?.abort();
		const ctrl = new AbortController();
		motion = ctrl;
		const ch = chapters[current];
		const s = computeStepState(ch.diagram, index, locale, ch.tab);
		const before: StepState | null =
			mode === 'enter'
				? {
						...s,
						nodes: Object.fromEntries(Object.keys(s.nodes).map((id) => [id, 'idle' as const])),
						visible: {
							nodes: Object.fromEntries(Object.keys(s.visible.nodes).map((id) => [id, false])),
							edges: Object.fromEntries(Object.keys(s.visible.edges).map((id) => [id, false])),
						},
					}
				: mode === 'step'
					? ch.shown
					: null;
		ch.shown = s;
		const moving = mode !== 'jump' && before !== null && !reducedMotion.matches;

		showChapter(ch);
		for (const [id, el] of ch.nodes) setClass(el, NODE_CLASSES, s.nodes[id] ?? 'idle');
		for (const [id, el] of ch.edges) setClass(el, EDGE_CLASSES, s.edges[id] ?? 'idle');
		for (const el of ch.edgeLabels) setText(el, s.edgeLabels[el.dataset.edgeLabel!] ?? '');

		// Only real changes reach the aria-live region.
		setText(title, s.title);
		setText(text, s.text);
		setText(count, `${ch.label} · ${stepOf.replace('{n}', String(index + 1)).replace('{total}', String(ch.total))}`);
		if (ch.dots) [...ch.dots.children].forEach((dot, i) => dot.classList.toggle('on', i <= index));

		// A button that just got disabled would drop focus to <body> and break the arrow keys.
		const canPrev = !atStart();
		const canNext = !atEnd();
		const lostFocus = (!canPrev && document.activeElement === prev) || (!canNext && document.activeElement === next);
		prev.disabled = !canPrev;
		next.disabled = !canNext;
		if (lostFocus) (canPrev ? prev : canNext ? next : root).focus();

		for (const line of ch.lines) line.classList.toggle('hl', s.lines.includes(Number(line.dataset.line)));
		if (ch.pre) reveal(ch.pre, ch.lines.filter((l) => l.classList.contains('hl')));

		const layout = tokenLayout(ch.diagram, s.tokens);
		if (!moving || !before) {
			applyVisibility(ch, s);
			for (const el of ch.labels) setText(el, s.nodeLabels[el.dataset.label!] ?? '');
			moveTokens(ch.tokens, layout, { animate: false });
			return Promise.resolve();
		}

		// Entering elements stay hidden until their turn; everything else is shown or hidden now.
		const enteringNodes = new Set([...ch.nodes.keys()].filter((id) => s.visible.nodes[id] && !before.visible.nodes[id]));
		const enteringEdges = new Set([...ch.edges.keys()].filter((id) => s.visible.edges[id] && !before.visible.edges[id]));
		for (const [id, el] of ch.nodes) el.classList.toggle('is-hidden', enteringNodes.has(id) || !s.visible.nodes[id]);
		for (const [id, el] of ch.edges) el.classList.toggle('is-hidden', enteringEdges.has(id) || !s.visible.edges[id]);
		// Abort (rapid click, chapter switch, pause) leaves exactly this step's visibility. Registered
		// before the animations' own listeners, which then clear their inline styles.
		ctrl.signal.addEventListener('abort', () => applyVisibility(ch, s));
		// An entering node shows its label for this step from the start (no tween, no pulse).
		for (const el of ch.labels) if (enteringNodes.has(el.dataset.label!)) setText(el, s.nodeLabels[el.dataset.label!] ?? '');
		// Entering a chapter: its tokens start where this step puts them.
		if (mode === 'enter') moveTokens(ch.tokens, layout, { animate: false });

		const arrived = revealNodes([...enteringNodes].map((id) => ch.nodes.get(id)!), ctrl.signal)
			.then(() => drawEdges([...enteringEdges].map((id) => ch.edges.get(id)!), ctrl.signal))
			.then(() => playMessages(root, ch.svg, s.messages, { reduced: false, signal: ctrl.signal }));
		void arrived.then(() => {
			if (ctrl.signal.aborted) return;
			// A node pulses when its label changes or it just became active.
			const changed = new Set<string>();
			for (const el of ch.labels) {
				const id = el.dataset.label!;
				if (enteringNodes.has(id)) continue; // already written before it faded in
				const from = before.nodeLabels[id] ?? '';
				const to = s.nodeLabels[id] ?? '';
				void tweenLabel(el, from, to, false, ctrl.signal);
				if (from !== to) changed.add(id);
			}
			for (const id of ch.nodes.keys()) if (s.nodes[id] === 'active' && before.nodes[id] !== 'active') changed.add(id);
			for (const id of enteringNodes) changed.delete(id); // a node that just entered does not pulse
			for (const id of changed) pulse(ch.nodes.get(id)!);
			moveTokens(ch.tokens, layout, { animate: true });
		});
		// Labels and tokens must be right even if this is aborted before the messages arrive (a
		// later render, if that is what aborted, then applies its own state on top).
		ctrl.signal.addEventListener('abort', () => {
			for (const el of ch.labels) setText(el, s.nodeLabels[el.dataset.label!] ?? '');
			moveTokens(ch.tokens, layout, { animate: false });
		});
		return arrived;
	}

	/** One step forward, crossing into the next chapter after the last step. */
	function forward(): Promise<void> {
		if (index < chapters[current].total - 1) {
			index += 1;
			return render('step');
		}
		if (current < chapters.length - 1) {
			current += 1;
			index = 0;
			const done = render('enter');
			fit(); // the new chapter brings its own viewBox
			return done;
		}
		return Promise.resolve();
	}

	/** One step back, to the previous chapter's last step from a first step. No animation. */
	function backward() {
		if (index > 0) index -= 1;
		else if (current > 0) {
			current -= 1;
			index = chapters[current].total - 1;
		} else return;
		void render('jump');
		fit();
	}

	/** The chapter selector: step 1 of that chapter, at once. */
	function selectChapter(to: number) {
		if (to === current) return;
		current = to;
		index = 0;
		void render('jump');
		fit();
	}

	function setPlaying(on: boolean) {
		if (playing === on) return;
		playing = on;
		playRun += 1;
		// The visible label is the accessible name and names the action; the glyph is aria-hidden.
		play.classList.toggle('is-playing', on);
		setText(playIcon, on ? '⏸︎' : '▶︎');
		setText(playText, on ? play.dataset.pauseLabel! : play.dataset.playLabel!);
	}

	const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

	async function autoplay() {
		const run = playRun;
		const still = () => playing && run === playRun;
		if (atEnd()) {
			// From the very end, ▶ starts over at the story's first step.
			current = 0;
			index = 0;
			await render('jump');
			fit();
			await wait(READ_MS);
		}
		while (still() && !atEnd()) {
			await forward();
			if (!still() || atEnd()) break;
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
		backward();
	});
	next.addEventListener('click', () => {
		stop();
		void forward();
	});
	chapters.forEach((ch, i) => {
		ch.tabButton?.addEventListener('click', () => {
			stop();
			selectChapter(i);
		});
	});
	// Any other click in the player (the diagram, the code) also pauses.
	root.addEventListener('pointerdown', (e) => {
		if (!(e.target instanceof Element && e.target.closest('[data-play]'))) stop();
	});
	root.addEventListener('keydown', (e) => {
		const target = e.target instanceof Element ? e.target : null;
		const onPlay = target?.closest('[data-play]') && (e.key === 'Enter' || e.key === ' ');
		if (!onPlay && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) stop();
		if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		// Inside the code pane the arrows scroll it sideways.
		if (target?.closest('pre')) return;
		// On the chapter selector the arrows, Home and End move between the tabs (ARIA tabs,
		// automatic activation).
		if (target?.closest('[role="tablist"]')) {
			const last = chapters.length - 1;
			const to =
				e.key === 'ArrowLeft' ? (current + last) % chapters.length
				: e.key === 'ArrowRight' ? (current + 1) % chapters.length
				: e.key === 'Home' ? 0
				: e.key === 'End' ? last
				: -1;
			if (to < 0) return;
			e.preventDefault();
			selectChapter(to);
			chapters[to].tabButton?.focus();
			return;
		}
		if (e.key === 'ArrowLeft') backward();
		else if (e.key === 'ArrowRight') void forward();
		else return;
		e.preventDefault();
	});

	// Enhanced: the interactive parts lose [hidden] (html.js already laid them out and hid the
	// no-JavaScript lists, see StepPlayer.astro); each chapter becomes the panel of its tab, and
	// .is-enhanced hands the choice of chapter over to the [hidden] attribute.
	for (const el of root.querySelectorAll<HTMLElement>('[data-controls], [data-narration], [data-chapter-tabs]')) el.hidden = false;
	for (const ch of chapters) ch.el.setAttribute('role', 'tabpanel');
	root.classList.add('is-enhanced');
	void render('jump');

	// Stage: the diagram column is as wide as the active diagram needs to fill its height (its
	// aspect ratio), within [DIAGRAM_MIN, DIAGRAM_MAX] of the width; the code gets the rest. The
	// panel only shows margins when that clamp applies. Stacked, the CSS grid is left alone.
	const px = (v: string) => parseFloat(v) || 0;
	function fit() {
		if (!stage.matches) {
			root.style.gridTemplateColumns = '';
			reserveNarration();
			return;
		}
		const { svg, diagram } = chapters[current];
		const [vbW, vbH] = diagram.viewBox;
		const box = getComputedStyle(svg);
		const padX = px(box.paddingLeft) + px(box.paddingRight) + px(box.borderLeftWidth) + px(box.borderRightWidth);
		const padY = px(box.paddingTop) + px(box.paddingBottom) + px(box.borderTopWidth) + px(box.borderBottomWidth);
		// The SVG's grid area runs from under the selector to above the controls; its height does
		// not depend on the column widths.
		const height = svg.getBoundingClientRect().height - padY;
		const total = root.clientWidth;
		const codeMin = CODE_MIN_REM * px(getComputedStyle(document.documentElement).fontSize);
		const max = Math.min(DIAGRAM_MAX * total, total - px(getComputedStyle(root).columnGap) - codeMin);
		const width = Math.max(DIAGRAM_MIN * total, Math.min((height * vbW) / vbH + padX, max));
		const columns = `${Math.round(width)}px minmax(0, 1fr)`;
		if (root.style.gridTemplateColumns !== columns) root.style.gridTemplateColumns = columns;
		reserveNarration();
	}

	// Stage: the narration shares the right column with the code pane, so a step with a longer text
	// would shrink the code and make it jump. It is kept as tall as the page's longest narration at
	// the current width (both chapters), so the code pane holds one size through every step. That
	// reservation stops at NARRATION_MAX of the player's height; past it, a narration scrolls inside
	// its own box instead of squeezing the code. Measured on a hidden copy, again whenever the
	// width, the height or the fonts change.
	const narration = root.querySelector<HTMLElement>('[data-narration]')!;
	const allSteps = chapters.flatMap((ch) => ch.diagram.steps);
	let reservedKey = '';
	function reserveNarration() {
		if (!stage.matches) {
			reservedKey = '';
			narration.style.minHeight = narration.style.maxHeight = narration.style.overflowY = '';
			return;
		}
		const width = narration.getBoundingClientRect().width;
		const key = `${width}x${root.clientHeight}`;
		if (width === 0 || key === reservedKey) return;
		reservedKey = key;
		const probe = narration.cloneNode(true) as HTMLElement;
		probe.removeAttribute('data-narration');
		probe.removeAttribute('aria-live');
		probe.setAttribute('aria-hidden', 'true');
		Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', boxSizing: 'border-box', width: `${width}px`, minHeight: '', maxHeight: '', overflowY: '' });
		root.append(probe);
		const probeTitle = probe.querySelector<HTMLElement>('[data-title]')!;
		const probeText = probe.querySelector<HTMLElement>('[data-text]')!;
		let tallest = 0;
		for (const s of allSteps) {
			probeTitle.textContent = s.title[locale];
			probeText.textContent = s.text[locale];
			tallest = Math.max(tallest, probe.getBoundingClientRect().height);
		}
		probe.remove();
		const cap = Math.round(NARRATION_MAX * root.clientHeight);
		narration.style.boxSizing = 'border-box';
		narration.style.minHeight = `${Math.min(Math.ceil(tallest), cap)}px`;
		narration.style.maxHeight = `${cap}px`;
		narration.style.overflowY = 'auto';
	}
	void document.fonts?.ready.then(() => {
		reservedKey = '';
		fit();
	});

	const observer = new ResizeObserver(fit);
	observer.observe(root);
	observer.observe(controls); // the controls may wrap when the column narrows
	observer.observe(tablist);
	stage.addEventListener('change', fit);
	fit();
}

for (const root of document.querySelectorAll<HTMLElement>('[data-step-player]')) setup(root);
