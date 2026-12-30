<script lang="ts">
	import { wispThemes, WISP_THEME_KEY } from '$lib/domain/wisp-themes';
	
	let name = $state(typeof localStorage === 'undefined' ? null : (localStorage.getItem(WISP_THEME_KEY) ?? (localStorage.getItem('weeklytracker.workspace') === 'advanced' ? null : 'Aurora')));
	const theme = $derived(wispThemes.find((option) => option.name === name));
	let canvas: HTMLCanvasElement;

	$effect(() => {
		window.addEventListener('wisp-theme', applySavedTheme);
		return () => window.removeEventListener('wisp-theme', applySavedTheme);
	});

	function applySavedTheme() {
		name = (localStorage.getItem(WISP_THEME_KEY) ?? (localStorage.getItem('weeklytracker.workspace') === 'advanced' ? null : 'Aurora'));
	}

	function paint(node: HTMLCanvasElement, landscape: NonNullable<(typeof wispThemes)[number]['landscape']>) {
		const ctx = node.getContext('2d');
		if (!ctx) return;
		const width = 1440;
		const height = 900;
		node.width = width;
		node.height = height;

		function fill(gradient: CanvasGradient, colors: string[]) {
			colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
			ctx!.fillStyle = gradient;
			ctx!.fillRect(0, 0, width, height);
		}

		fill(ctx.createLinearGradient(0, 0, 0, height), landscape.sky);
		fill(ctx.createRadialGradient(1020, 390, 0, 1020, 390, 650), landscape.glow);
		landscape.hills.forEach((color, layer) => {
			ctx.fillStyle = color;
			ctx.beginPath();
			ctx.moveTo(0, height);
			for (let x = 0; x <= width; x += 4) {
				const y = 280 + layer * 58
					- 121 * Math.cos(x / 263 + layer * .57)
					+ 35 * Math.sin(x / 77 + layer * 3)
					+ 11 * Math.sin(x / 19 + layer);
				ctx.lineTo(x, y);
			}
			ctx.lineTo(width, height);
			ctx.fill();
		});
	}

	$effect(() => {
		const root = document.documentElement;
		const current = theme;
		if (!current) return;
		root.dataset.wisp = current.name;
		for (const key of ['base', 'panel', 'tile', 'ink', 'accent'] as const) {
			root.style.setProperty('--wisp-' + key, current[key]);
		}
		if (canvas && current.landscape) paint(canvas, current.landscape);
		return () => {
			delete root.dataset.wisp;
			for (const key of ['base', 'panel', 'tile', 'ink', 'accent']) root.style.removeProperty('--wisp-' + key);
		};
	});
</script>

<svelte:window onstorage={applySavedTheme} />
<canvas bind:this={canvas} hidden={!theme?.landscape} aria-hidden="true" class="wisp-backdrop"></canvas>
