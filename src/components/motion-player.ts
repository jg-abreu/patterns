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

/** A node that enters fades in and grows from 0.92 to 1 over this long. */
export const NODE_ENTER_MS = 350;
/** An edge that enters draws itself from its source to its target over this long. */
export const EDGE_DRAW_MS = 500;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Runs `frame(eased t)` for `ms`; abort (or the end) calls `finish` once and resolves. */
function tween(ms: number, frame: (t: number) => void, finish: () => void, signal?: AbortSignal): Promise<void> {
	if (signal?.aborted) {
		finish();
		return Promise.resolve();
	}
	return new Promise((resolve) => {
		let id = 0;
		let start = 0;
		const done = () => {
			cancelAnimationFrame(id);
			signal?.removeEventListener('abort', done);
			finish();
			resolve();
		};
		signal?.addEventListener('abort', done, { once: true });
		const tick = (now: number) => {
			if (!start) start = now;
			const t = Math.min(1, (now - start) / ms);
			frame(easeOut(t));
			if (t < 1) id = requestAnimationFrame(tick);
			else done();
		};
		frame(0);
		id = requestAnimationFrame(tick);
	});
}

/**
 * Reveals nodes that enter the scene (spec 7.8 item 7): each one stops being `.is-hidden` and fades
 * in while growing from 0.92 to 1. Resolves when they are all in; abort shows them at once.
 */
export function revealNodes(els: SVGGElement[], signal?: AbortSignal): Promise<void> {
	// Aborted already: whoever aborted has set the visibility; touch nothing.
	if (els.length === 0 || signal?.aborted) return Promise.resolve();
	const set = (opacity: string, transform: string) => {
		for (const el of els) {
			el.style.opacity = opacity;
			el.style.transform = transform;
		}
	};
	for (const el of els) el.classList.remove('is-hidden');
	return tween(
		NODE_ENTER_MS,
		(t) => set(String(t), `scale(${(0.92 + 0.08 * t).toFixed(4)})`),
		() => set('', ''),
		signal,
	);
}

let maskSeq = 0;

/**
 * Draws edges that enter the scene from source to target, their label fading in with them. The
 * edge's own path keeps its style (a `flow` edge keeps its running dashes): a mask made of a copy
 * of the path, wide and white, is revealed with stroke-dasharray/dashoffset. The arrowhead stays
 * hidden (`.is-drawing`) until the line reaches it. Resolves when they are all drawn; abort shows
 * them finished at once.
 */
export function drawEdges(els: SVGGElement[], signal?: AbortSignal): Promise<void> {
	// Aborted already (this runs after the nodes' entrance): a later render may own these elements
	// now, so touch nothing.
	if (els.length === 0 || signal?.aborted) return Promise.resolve();
	const parts = els.map((el) => {
		const path = el.querySelector<SVGGeometryElement>('path');
		const label = el.querySelector<SVGElement>('.edge-label');
		const length = path ? path.getTotalLength() : 0;
		let mask: SVGMaskElement | null = null;
		let reveal: SVGPathElement | null = null;
		const svg = el.ownerSVGElement;
		if (path && svg) {
			// userSpaceOnUse: a straight line has a zero-height bounding box, which would mask it all.
			const vb = svg.viewBox.baseVal;
			mask = svgEl('mask', {
				id: `edge-draw-${++maskSeq}`,
				maskUnits: 'userSpaceOnUse',
				x: vb.x - vb.width,
				y: vb.y - vb.height,
				width: vb.width * 3,
				height: vb.height * 3,
			});
			reveal = svgEl('path', {
				d: path.getAttribute('d') ?? '',
				fill: 'none',
				stroke: '#fff',
				'stroke-width': 16,
				'stroke-dasharray': `${length} ${length}`,
				'stroke-dashoffset': length,
			});
			mask.append(reveal);
			(svg.querySelector('defs') ?? svg).append(mask);
			path.setAttribute('mask', `url(#${mask.id})`);
		}
		el.classList.add('is-drawing');
		el.classList.remove('is-hidden');
		// The label's resting opacity depends on the edge state (which may have just changed and
		// be mid-transition): read it with transitions off, then fade towards it.
		if (label) label.style.transition = 'none';
		const target = label ? parseFloat(getComputedStyle(label).opacity) || 1 : 1;
		if (label) label.style.opacity = '0';
		return { el, path, label, length, target, mask, reveal };
	});
	return tween(
		EDGE_DRAW_MS,
		(t) => {
			for (const p of parts) {
				p.reveal?.setAttribute('stroke-dashoffset', String(p.length * (1 - t)));
				if (p.label) p.label.style.opacity = String(p.target * t);
			}
		},
		() => {
			for (const p of parts) {
				p.el.classList.remove('is-drawing');
				p.path?.removeAttribute('mask');
				p.mask?.remove();
				if (p.label) {
					p.label.style.opacity = '';
					p.label.style.transition = '';
				}
			}
		},
		signal,
	);
}
