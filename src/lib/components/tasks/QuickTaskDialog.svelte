<script lang="ts">
	import TaskTags from './TaskTags.svelte';
	import { availableTags, tagFilters } from '$lib/stores/tag-filters.svelte';
	import { Button } from '$lib/components/ui/button';
	import { plannerStore } from '$lib/stores/planner.svelte';
	import { uiStore } from '$lib/stores/ui.svelte';

	let dialog: HTMLDialogElement;
	let title = $state('');
	let tags = $state<string[]>([]);
	let date = $state('');
	let destination = $state('');
	let error = $state('');
	let busy = $state(false);
	let openedOnBackdrop = false;

	function isBackdrop(event: MouseEvent) {
		const bounds = dialog.getBoundingClientRect();
		return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right ||
			event.clientY < bounds.top || event.clientY > bounds.bottom);
	}

	export function open() {
		title = '';
		tags = availableTags([...plannerStore.weekTasks, ...plannerStore.listTasks]).filter((tag) => tagFilters.selected.includes(tag.toLowerCase()));
		error = '';
		destination = '';
		date = plannerStore.weekDays.find((day) => day.dateKey === uiStore.todayKey)?.dateKey
			?? plannerStore.weekDays[0]?.dateKey ?? uiStore.todayKey;
		dialog.showModal();
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		if (!title.trim()) {
			error = 'Enter a task title.';
			return;
		}
		busy = true;
		try {
			const task = destination
				? await plannerStore.createTaskInList(destination, title.trim(), tags)
				: await plannerStore.createTaskInDay(date, title.trim(), 'task', tags);
			dialog.close();
			uiStore.openTaskDetail(task.id);
		} catch {
			error = 'Could not save the task. Try again.';
		} finally {
			busy = false;
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<dialog bind:this={dialog} aria-labelledby="quick-task-title" class="wisp-glass m-auto w-[min(92vw,28rem)] max-h-[92dvh] overflow-hidden rounded-2xl border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40"
	onpointerdown={(e) => { openedOnBackdrop = isBackdrop(e); }}
	onclick={(e) => { if (openedOnBackdrop && isBackdrop(e) && !busy) dialog.close(); }}>
	<form class="flex max-h-[90dvh] flex-col" onsubmit={save}>
		<header class="flex shrink-0 items-center justify-between border-b px-5 py-3">
			<h2 id="quick-task-title" class="text-lg font-semibold">New task</h2>
			<Button type="button" variant="ghost" size="icon" aria-label="Close new task" disabled={busy}
				onclick={() => dialog.close()}>×</Button>
		</header>
		<div class="min-h-0 space-y-4 overflow-auto px-5 py-4">
		<label class="block text-sm">Title
			<input required bind:value={title} class="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 outline-none focus:border-foreground/45" />
		</label>
		<label class="block text-sm">Destination
			<select bind:value={destination} class="wisp-native-select mt-1 w-full rounded-xl border border-input bg-background px-3 py-2 pr-9">
				<option value="">Scheduled task</option>
				{#each plannerStore.lists as list (list.id)}
					<option value={list.id}>{list.title}</option>
				{/each}
			</select>
		</label>
		{#if !destination}
			<label class="block text-sm">Scheduled for
				<input type="date" required bind:value={date} class="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2" />
			</label>
		{/if}
		<TaskTags {tags} onChange={(next) => (tags = next)} />
		{#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
		</div>
		<div class="flex shrink-0 justify-end gap-2 border-t px-5 py-3">
			<Button type="button" variant="outline" disabled={busy} onclick={() => dialog.close()}>Cancel</Button>
			<Button type="submit" disabled={busy}>Add task</Button>
		</div>
	</form>
</dialog>
