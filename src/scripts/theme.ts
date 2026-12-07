// Theme switch: the head script in Base.astro already set data-theme before the first paint;
// this wires the toggle and keeps the browser bar color in sync. A stored choice wins over the system.
type Theme = 'light' | 'dark';

const root = document.documentElement;
const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const toggles = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
// Same values as --bg in Base.astro.
const barColors: Record<Theme, string> = { light: '#ffffff', dark: '#11141b' };

function apply(theme: Theme) {
	root.dataset.theme = theme;
	meta?.setAttribute('content', barColors[theme]);
	for (const toggle of toggles) toggle.setAttribute('aria-pressed', String(theme === 'light'));
}

for (const toggle of toggles) {
	toggle.hidden = false;
	toggle.addEventListener('click', () => {
		const next: Theme = root.dataset.theme === 'light' ? 'dark' : 'light';
		try {
			localStorage.setItem('theme', next);
		} catch {
			// Storage disabled: the switch still works for this page.
		}
		apply(next);
	});
}

apply(root.dataset.theme === 'light' ? 'light' : 'dark');
