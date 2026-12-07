// DOM side of the motion layer (spec 7.8): message pills along the edges, counting / fading
// labels, sliding tokens and node pulses. No animation library: requestAnimationFrame for what
// follows a path or counts, CSS transitions for the rest. Every animation takes an AbortSignal;
// aborting jumps it to its final state and leaves nothing behind.
import { fitTokenLabel, numericTween, waves, type TokenBox } from '../lib/diagram/motion.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** One wave of messages travels for this long. */
export const MESSAGE_MS = 800;
/** A label that counts, or fades out and in, takes this long. */
export const LABEL_MS = 600;
const FADE_OUT_MS = 220;
const PILL_H = 18;

export interface MotionMessage {
	edge: string;
	label: string;
	reverse: boolean;
	wave: number;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function svgEl<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) {
	const el = document.createElementNS(SVG_NS, name);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
	return el;
}

interface Pill {
	g: SVGGElement;
	path: SVGGeometryElement;
	length: number;
	reverse: boolean;
}

function makePill(layer: SVGGElement, svg: SVGSVGElement, m: MotionMessage): Pill | null {
	const path = svg.querySelector<SVGGeometryElement>(`[data-edge="${CSS.escape(m.edge)}"] path`);
	if (!path) return null;
	const g = svgEl('g', { class: 'msg' });
	if (m.label) {
		const rect = svgEl('rect', { y: -PILL_H / 2, height: PILL_H, rx: PILL_H / 2 });
		const text = svgEl('text', { y: 4, 'text-anchor': 'middle' });
		text.textContent = m.label;
		g.append(rect, text);
		layer.append(g);
		const w = Math.max(PILL_H, text.getComputedTextLength() + 16);
		rect.setAttribute('x', String(-w / 2));
		rect.setAttribute('width', String(w));
	} else {
		g.append(svgEl('circle', { r: 6 }));
		layer.append(g);
	}
	return { g, path, length: path.getTotalLength(), reverse: m.reverse };
}

function place(p: Pill, progress: number) {
	const at = p.path.getPointAtLength(p.length * (p.reverse ? 1 - progress : progress));
	p.g.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
}

/**
 * Sends one pill per message along its edge's path, wave after wave (MESSAGE_MS each). Pills fade
 * out on arrival. Resolves when the last wave arrives, at once when `reduced` (nothing is drawn),
 * and at once on abort (every pill removed).
 */
export function playMessages(
	root: Element,
	svg: SVGSVGElement,
	messages: MotionMessage[],
	opts: { reduced: boolean; signal?: AbortSignal },
): Promise<void> {
	const layer = svg.querySelector<SVGGElement>('[data-messages]') ?? root.querySelector<SVGGElement>('[data-messages]');
	if (opts.reduced || !layer || messages.length === 0 || opts.signal?.aborted) return Promise.resolve();
	const groups = waves(messages);
	const live = new Set<SVGGElement>();

	return new Promise((resolve) => {
		let wave = 0;
		let frame = 0;
		let start = 0;
		let pills: Pill[] = [];

		opts.signal?.addEventListener(
			'abort',
			() => {
				cancelAnimationFrame(frame);
				for (const g of live) g.remove();
				live.clear();
				resolve();
			},
			{ once: true },
		);

		const launch = () => {
			pills = groups[wave].map((i) => makePill(layer, svg, messages[i])).filter((p): p is Pill => p !== null);
			for (const p of pills) {
				live.add(p.g);
				place(p, 0);
			}
			start = 0;
			frame = requestAnimationFrame(tick);
		};

		const tick = (now: number) => {
			if (!start) start = now;
			const t = Math.min(1, (now - start) / MESSAGE_MS);
			for (const p of pills) place(p, easeInOut(t));
			if (t < 1) {
				frame = requestAnimationFrame(tick);
				return;
			}
			for (const p of pills) {
				p.g.classList.add('is-out');
				setTimeout(() => {
					p.g.remove();
					live.delete(p.g);
				}, FADE_OUT_MS);
			}
			wave += 1;
			if (wave < groups.length) launch();
			else resolve();
		};

		launch();
	});
}

/**
 * Changes a label's text. When the two texts differ only in numbers, the numbers count up (or
 * down) over LABEL_MS; otherwise the old text fades out and the new one fades in. Abort (or
 * `reduced`) writes the final text at once.
 */
export function tweenLabel(el: Element, from: string, to: string, reduced: boolean, signal?: AbortSignal): Promise<void> {
	const node = el as SVGElement;
	const finish = () => {
		node.textContent = to;
		node.style.opacity = '';
	};
	if (reduced || from === to || signal?.aborted) {
		finish();
		return Promise.resolve();
	}
	const counts = numericTween(from, to, 0) !== null;
	return new Promise((resolve) => {
		let frame = 0;
		let start = 0;
		signal?.addEventListener(
			'abort',
			() => {
				cancelAnimationFrame(frame);
				finish();
				resolve();
			},
			{ once: true },
		);
		const tick = (now: number) => {
			if (!start) start = now;
			const t = Math.min(1, (now - start) / LABEL_MS);
			if (counts) {
				node.textContent = numericTween(from, to, easeInOut(t)) ?? to;
			} else if (t < 0.5) {
				node.textContent = from;
				node.style.opacity = String(1 - 2 * t);
			} else {
				node.textContent = to;
				node.style.opacity = String(2 * t - 1);
			}
			if (t < 1) frame = requestAnimationFrame(tick);
			else {
				finish();
				resolve();
			}
		};
		frame = requestAnimationFrame(tick);
	});
}

/** A short "something changed here" pulse (the .is-pulse keyframes live in StepPlayer.astro). */
export function pulse(el: Element) {
	el.classList.remove('is-pulse');
	void (el as SVGGraphicsElement).getBoundingClientRect(); // restart the animation
	el.classList.add('is-pulse');
	const done = () => el.classList.remove('is-pulse');
	el.addEventListener('animationend', done, { once: true });
	setTimeout(done, 700);
}

function setTokenBox(el: SVGGElement, box: TokenBox) {
	el.style.transform = `translate(${box.x}px, ${box.y}px)`;
	const rect = el.querySelector('rect');
	const text = el.querySelector('text');
	rect?.setAttribute('width', String(box.w));
	if (text) {
		text.setAttribute('x', String(box.w / 2));
		text.textContent = fitTokenLabel(el.dataset.tokenLabel ?? text.textContent ?? '', box.w);
	}
}

/** Applies a style change with CSS transitions switched off for it. */
function withoutTransition(el: SVGGElement, change: () => void) {
	el.classList.add('no-motion');
	change();
	void getComputedStyle(el).transform; // flush, so the next change transitions from here
	el.classList.remove('no-motion');
}

/**
 * Puts every token where `layout` says (null = hidden). With `animate`, tokens slide with a CSS
 * transform transition, a token that appears fades in at its new place (it never slides in from
 * nowhere) and one that disappears fades out where it was. Without it, everything jumps.
 */
export function moveTokens(tokens: Iterable<SVGGElement>, layout: Record<string, TokenBox | null>, opts: { animate: boolean }) {
	for (const el of tokens) {
		const box = layout[el.dataset.token ?? ''] ?? null;
		const wasHidden = el.classList.contains('is-hidden');
		const apply = () => {
			if (box) setTokenBox(el, box);
			el.classList.toggle('is-hidden', !box);
		};
		if (!opts.animate) withoutTransition(el, apply);
		else if (box && wasHidden) {
			withoutTransition(el, () => setTokenBox(el, box));
			el.classList.remove('is-hidden');
		} else apply();
	}
}
