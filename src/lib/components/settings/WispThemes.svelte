<script lang="ts">
	import { wispThemes, WISP_THEME_KEY } from '$lib/domain/wisp-themes';
	import { uiStore } from '$lib/stores/ui.svelte';

	let selected = $state(typeof localStorage === 'undefined' ? '' : localStorage.getItem(WISP_THEME_KEY) ?? '');
	let solid = $state(false);

	function choose(name: string) {
		selected = name;
		const theme = wispThemes.find((option) => option.name === name);
		if (theme) {
			localStorage.setItem(WISP_THEME_KEY, name);
			uiStore.setDarkMode(!['White', 'Ivory', 'Mist'].includes(name));
		} else {
			localStorage.removeItem(WISP_THEME_KEY);
		}
		window.dispatchEvent(new Event('wisp-theme'));
	}
</script>

<section class="space-y-3 rounded-2xl border bg-card p-4" aria-label="Wisp themes">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h3 class="font-semibold">Wisp themes</h3>
		<div class="flex flex-wrap gap-1">
			<button type="button" class="rounded-lg px-2 py-1 text-xs aria-pressed:bg-accent" aria-pressed={!solid} onclick={() => (solid = false)}>Landscape</button>
			<button type="button" class="rounded-lg px-2 py-1 text-xs aria-pressed:bg-accent" aria-pressed={solid} onclick={() => (solid = true)}>Solid</button>
			<button type="button" class="rounded-lg px-2 py-1 text-xs aria-pressed:bg-accent" aria-pressed={!selected} onclick={() => choose('')}>Classic</button>
		</div>
	</div>
	<div class="grid grid-cols-3 gap-2">
		{#each wispThemes.filter((theme) => Boolean(theme.landscape) !== solid) as theme (theme.name)}
			<button type="button" aria-pressed={selected === theme.name} onclick={() => choose(theme.name)}
				class="min-w-0 rounded-xl border p-1 text-xs aria-pressed:border-current">
				<span class="mb-1 block h-9 rounded-lg border border-white/20" aria-hidden="true"
					style:background={`linear-gradient(145deg, ${theme.landscape?.sky[2] ?? theme.tile}, ${theme.base} 74%)`}></span>
				{theme.name}
			</button>
		{/each}
	</div>
</section>
