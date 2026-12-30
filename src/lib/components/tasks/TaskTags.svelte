<script lang="ts">
	import { normalizeTags } from '$lib/domain/task-tags';
	import { availableTags } from '$lib/stores/tag-filters.svelte';
	import { plannerStore } from '$lib/stores/planner.svelte';

	let { tags, onChange }: { tags: string[]; onChange: (next: string[]) => void } = $props();
	let draft = $state('');
	const options = $derived(availableTags([...plannerStore.weekTasks, ...plannerStore.listTasks]));
	const selected = $derived(new Set(tags.map((tag) => tag.toLowerCase())));

	function toggle(tag: string) {
		const key = tag.toLowerCase();
		onChange(selected.has(key)
			? tags.filter((name) => name.toLowerCase() !== key)
			: normalizeTags([...tags, tag]));
	}
	function add() {
		const next = normalizeTags([...tags, draft]);
		if (next.length > tags.length) onChange(next);
		draft = '';
	}
</script>

<fieldset class="my-2 min-w-0 space-y-2">
	<legend class="text-xs font-medium">Tags</legend>
	<div class="flex flex-wrap gap-1.5">
		{#each new Map([...tags, ...options].map((tag) => [tag.toLowerCase(), tag])).values() as tag (tag.toLowerCase())}
			<button type="button" aria-pressed={selected.has(tag.toLowerCase())} onclick={() => toggle(tag)}
				class="rounded-lg border px-2 py-1 text-xs hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent">{tag}</button>
		{/each}
	</div>
	<div class="flex gap-2">
		<input aria-label="New tag" placeholder="New tag" maxlength="32" bind:value={draft}
			onkeydown={(event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); add(); } }}
			class="min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2 py-1 text-sm outline-none focus:border-foreground/45" />
		<button type="button" onclick={add} disabled={!draft.trim() || tags.length >= 12}
			class="rounded-lg border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50">Add tag</button>
	</div>
</fieldset>
