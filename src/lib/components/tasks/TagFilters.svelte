<script lang="ts">
	import { plannerStore } from '$lib/stores/planner.svelte';
	import { availableTags, tagFilters, toggleTagFilter } from '$lib/stores/tag-filters.svelte';
	const options = $derived(availableTags([...plannerStore.weekTasks, ...plannerStore.listTasks]));
	const labels = $derived([...new Map([...options, ...tagFilters.selected]
		.map((tag) => [tag.toLowerCase(), options.find((name) => name.toLowerCase() === tag) ?? tag])).values()]);
</script>

<div class="flex shrink-0 flex-wrap items-center gap-1.5 px-4 py-2 print:hidden" role="group" aria-label="Filter tasks by tag">
	<button type="button" aria-pressed={!tagFilters.selected.length} onclick={() => (tagFilters.selected = [])}
		class="rounded-xl border border-transparent px-2.5 py-1 text-xs hover:bg-accent aria-pressed:border-border aria-pressed:bg-accent">All tasks</button>
	{#each labels as tag (tag.toLowerCase())}
		<button type="button" aria-pressed={tagFilters.selected.includes(tag.toLowerCase())} onclick={() => toggleTagFilter(tag)}
			class="max-w-full truncate rounded-xl border border-transparent px-2.5 py-1 text-xs hover:bg-accent aria-pressed:border-border aria-pressed:bg-accent">{tag}</button>
	{/each}
</div>
