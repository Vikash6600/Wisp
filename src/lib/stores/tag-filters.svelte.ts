import { normalizeTags, starterTags } from '$lib/domain/task-tags';
import type { Task } from '$lib/domain/types';

export const tagFilters = $state({ selected: [] as string[] });

export function availableTags(tasks: Task[]): string[] {
	const names = new Map(starterTags.map((name) => [name.toLowerCase(), name]));
	for (const task of tasks) {
		for (const tag of normalizeTags(task.tags)) {
			if (!names.has(tag.toLowerCase())) names.set(tag.toLowerCase(), tag);
		}
	}
	return [...names.values()];
}

export function matchesTagFilter(task: Task): boolean {
	return !tagFilters.selected.length ||
		(task.tags ?? []).some((tag) => tagFilters.selected.includes(tag.toLowerCase()));
}

export function toggleTagFilter(name: string) {
	const key = name.toLowerCase();
	tagFilters.selected = tagFilters.selected.includes(key)
		? tagFilters.selected.filter((tag) => tag !== key)
		: [...tagFilters.selected, key];
}
