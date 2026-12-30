import { i18n } from '$lib/i18n';
import { syncStore } from '../sync.svelte';
import { commands } from '$lib/commands';
import { addDays, getWeekStartKey } from '$lib/domain/dates';
import { normalizeTags } from '$lib/domain/task-tags';
import { parseVirtualTaskId } from '$lib/domain/recurrence';
import type { Task } from '$lib/domain/types';
import { plannerStore as planner } from '../planner.svelte';
import { uiStore as ui } from '../ui.svelte';

type Destination = { date: string | null; list: string | null };
type Item = { id?: string; name: string; done: boolean };
type Draft = Destination & {
	id?: string;
	name: string;
	notes: string;
	tags: string[];
	subs: Item[];
	version?: number;
	startMinute?: number | null;
	durationMinutes?: number | null;
	originalSubs?: Item[];
};

function item(t: Task) {
	return { id: t.id, name: t.title, done: t.completed, version: t.updatedAt };
}

function card(t: Task, d: number) {
	const time =
		t.startMinute === null
			? ''
			: new Date(2000, 0, 1, 0, t.startMinute).toLocaleTimeString(i18n.locale, {
					hour: 'numeric',
					minute: '2-digit',
					hour12: ui.timeFormat === '12h'
				});
	return {
		...item(t),
		d,
		time,
		tags: [...(t.tags ?? [])],
		notes: t.notes,
		kind: t.kind,
		recurring: !!t.recurrenceId,
		scheduledOnly: !!(t.recurrenceId || t.linkedListId || t.linkedSpaceId || t.kind === 'event'),
		startMinute: t.startMinute,
		durationMinutes: t.durationMinutes,
		subs: planner.getSubtasksFromCache(t.id).map(item)
	};
}

export function snapshot(theme: string) {
	const start = getWeekStartKey(planner.anchorDate, ui.weekStartsOn);
	const lists = planner.lists.map((l) => ({ id: l.id, name: l.title, color: l.color }));
	const tasks = Array.from({ length: 7 }, (_, i) =>
		planner.getRootTasksForDay(addDays(start, i)).map((t) => card(t, i))
	).flat();
	lists.forEach((l, i) =>
		tasks.push(...planner.getRootTasksForList(l.id).map((t) => card(t, i + 7)))
	);
	return {
		locale: i18n.locale,
		visibleDays: [...ui.visibleDays],
		hideCompleted: ui.hideCompleted,
		anchor: planner.anchorDate,
		start: ui.weekStartsOn,
		today: ui.todayKey,
		lists,
		tasks,
		theme
	};
}

function target(to: Destination) {
	if (to.date) return { type: 'day' as const, scheduledDate: to.date };
	if (!to.list || !planner.lists.some((l) => l.id === to.list))
		throw new Error('Choose an available list.');
	return { type: 'list' as const, listId: to.list };
}

function previous(t: Task) {
	return t.listId
		? { type: 'list' as const, listId: t.listId, sortOrder: t.sortOrder }
		: {
				type: 'day' as const,
				scheduledDate: t.scheduledDate!,
				sortOrder: t.sortOrder,
				startMinute: t.startMinute,
				durationMinutes: t.durationMinutes
			};
}

export async function move(id: string, to: Destination) {
	const old = planner.getTaskByIdFromCache(id);
	if (!old) throw new Error('Task no longer available.');
	const next = target(to);
	const moved =
		next.type === 'day'
			? await planner.moveTaskToDay(id, next.scheduledDate, old.startMinute, old.durationMinutes)
			: await planner.moveTaskToList(id, next.listId);
	return {
		id: moved.id,
		undo: async () => {
			const latest = await commands.getTaskById(moved.id);
			if (!latest || latest.updatedAt !== moved.updatedAt)
				throw new Error('Task changed since the move.');
			const occurrence = old.occurrenceDate ?? old.scheduledDate;
			const skipped =
				old.recurrenceId && occurrence && next.type === 'list'
					? (await commands.listWeekTasks(occurrence, occurrence)).find(
							(t) =>
								t.recurrenceId === old.recurrenceId &&
								t.occurrenceDate === occurrence &&
								t.isSkipped
						)
					: null;
			await commands.moveTask(moved.id, previous(old));
			try {
				if (skipped) await commands.deleteTask(skipped.id);
				if (next.type === 'list' && (old.recurrenceId || old.linkedListId || old.linkedSpaceId))
					await commands.updateTask(moved.id, {
						recurrenceId: old.recurrenceId,
						occurrenceDate: old.occurrenceDate,
						linkedListId: old.linkedListId,
						linkedSpaceId: old.linkedSpaceId
					});
			} catch (error) {
				if (skipped) {
					await commands.restoreTask(skipped.id);
					await commands.updateTask(skipped.id, { isSkipped: true });
				}
				await commands.moveTask(moved.id, next);
				throw error;
			} finally {
				syncStore.notifyLocalMutation();
				await planner.refreshAllTaskViews();
			}
		}
	};
}

export async function save(draft: Draft) {
	const old = draft.id ? planner.getTaskByIdFromCache(draft.id) : null;
	if (draft.id && (!old || old.updatedAt !== draft.version))
		throw new Error('Task changed. Reopen it to edit.');
	const children = old ? planner.getSubtasksFromCache(old.id) : [];
	if (old && JSON.stringify(children.map(item)) !== JSON.stringify(draft.originalSubs))
		throw new Error('Subtasks changed. Reopen the task.');
	if (draft.tags.length > 12) throw new Error('Select up to 12 tags.');
	const dest = target(draft);
	const timing = {
		startMinute: draft.startMinute === undefined ? old?.startMinute ?? null : draft.startMinute,
		durationMinutes: draft.durationMinutes === undefined ? old?.durationMinutes ?? null : draft.durationMinutes
	};
	const occurrence = old && parseVirtualTaskId(old.id);
	const childIds = new Map<string, string>();
	const fields = { title: draft.name, notes: draft.notes || null, tags: normalizeTags(draft.tags) };
	const inverses: Array<() => Promise<unknown>> = [];
	async function undo() {
		try {
			for (const revert of inverses.slice().reverse()) await revert();
		} finally {
			syncStore.notifyLocalMutation();
			await planner.refreshAllTaskViews();
		}
	}
	try {
		let id: string;
		if (old) {
			id = old.id;
			if (occurrence) {
				const { ruleId, occurrenceDate } = occurrence;
				id = (await commands.materializeRecurrenceOccurrence(ruleId, occurrenceDate)).id;
				if (children.length) {
					const day = await commands.listWeekTasks(occurrenceDate, occurrenceDate);
					const materialized = planner.getSubtasksFor(id, day);
					if (children.length !== materialized.length)
						throw new Error('Subtasks changed. Reopen the task.');
					children.forEach((child, index) => childIds.set(child.id, materialized[index].id));
				}
			}
			if (
				old.scheduledDate !== draft.date ||
				old.listId !== draft.list ||
				(dest.type === 'day' &&
					(timing.startMinute !== (old.startMinute ?? null) ||
						timing.durationMinutes !== (old.durationMinutes ?? null)))
			) {
				await commands.moveTask(
					id,
					dest.type === 'day'
						? { ...dest, ...timing, sortOrder: old.scheduledDate === draft.date ? old.sortOrder : undefined }
						: dest
				);
				inverses.push(() => commands.moveTask(id, previous(old)));
			}
			await commands.updateTask(id, fields);
			inverses.push(() =>
				commands.updateTask(id, { title: old.title, notes: old.notes, tags: old.tags ?? [] })
			);
		} else {
			const task = await commands.createTask({
				...fields,
				scheduledDate: draft.date,
				listId: draft.list,
				...timing
			});
			id = task.id;
			inverses.push(() => commands.deleteTask(id));
		}
		for (const sub of draft.subs) {
			const prior = children.find((t) => t.id === sub.id);
			if (sub.id && !prior) throw new Error('Subtasks changed. Reopen the task.');
			if (!prior) {
				const added = await commands.createTask({ parentId: id, title: sub.name });
				if (old) inverses.push(() => commands.deleteTask(added.id));
				if (sub.done) await commands.toggleTask(added.id, true);
			} else {
				const subId = childIds.get(prior.id) ?? prior.id;
				if (prior.title !== sub.name) {
					await commands.updateTask(subId, { title: sub.name });
					inverses.push(() => commands.updateTask(subId, { title: prior.title }));
				}
				if (prior.completed !== sub.done) {
					await commands.toggleTask(subId, sub.done);
					inverses.push(() => commands.toggleTask(subId, prior.completed));
				}
			}
		}
		for (const sub of children) {
			if (!draft.subs.some((s) => s.id === sub.id)) {
				const subId = childIds.get(sub.id) ?? sub.id;
				await commands.deleteTask(subId);
				inverses.push(() => commands.restoreTask(subId));
			}
		}
		if (draft.date) await planner.goToDate(draft.date);
		syncStore.notifyLocalMutation();
		await planner.refreshAllTaskViews();
		return { id, undo };
	} catch (error) {
		await undo();
		throw error;
	}
}

export async function remove(id: string, version: number) {
	const task = planner.getTaskByIdFromCache(id);
	if (!task || task.updatedAt !== version) throw new Error('Task changed. Reopen it to delete.');

	const occurrence = parseVirtualTaskId(id);
	const recurring = !!(occurrence || task.recurrenceId);
	if (occurrence) {
		const materialized = await commands.materializeRecurrenceOccurrence(
			occurrence.ruleId,
			occurrence.occurrenceDate
		);
		id = materialized.id;
	}
	if (recurring) {
		await commands.updateTask(id, { isSkipped: true });
	} else {
		await commands.deleteTask(id);
	}
	const refresh = async () => {
		syncStore.notifyLocalMutation();
		await planner.refreshAllTaskViews();
	};
	await refresh();
	return {
		id,
		undo: async () => {
			if (recurring) await commands.updateTask(id, { isSkipped: false });
			else await commands.restoreTask(id);
			await refresh();
		}
	};
}

export async function list(title: string, color: string) {
	const created = await commands.createList({ title, color, spaceId: ui.activeSpaceId });
	syncStore.notifyLocalMutation();
	await Promise.all([planner.refreshSpaces(), planner.refreshLists(ui.activeSpaceId)]);
	return { id: created.id, undo: () => planner.deleteList(created.id) };
}

export async function toggle(id: string, done: boolean) {
	await planner.toggleTask(id, done);
	return {
		id,
		undo: planner.getTaskByIdFromCache(id) ? () => planner.toggleTask(id, !done) : undefined
	};
}
