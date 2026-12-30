import { beforeEach, expect, it, vi } from 'vitest';

const commands = vi.hoisted(() => ({
	getTaskById: vi.fn(),
	materializeRecurrenceOccurrence: vi.fn(),
	moveTask: vi.fn(),
	listWeekTasks: vi.fn(),
	createTask: vi.fn(),
	updateTask: vi.fn(),
	toggleTask: vi.fn(),
	deleteTask: vi.fn(),
	restoreTask: vi.fn()
}));
const planner = vi.hoisted(() => ({
	lists: [{ id: 'inbox' }],
	moveTaskToDay: vi.fn(),
	moveTaskToList: vi.fn(),
	getTaskByIdFromCache: vi.fn(),
	getSubtasksFromCache: vi.fn(),
	goToDate: vi.fn(),
	refreshAllTaskViews: vi.fn()
}));
vi.mock('$lib/commands', () => ({ commands }));
vi.mock('../planner.svelte', () => ({ plannerStore: planner }));
vi.mock('../ui.svelte', () => ({ uiStore: {} }));
vi.mock('../sync.svelte', () => ({ syncStore: { notifyLocalMutation: vi.fn() } }));

import { move, remove, save } from './wisp';

const draft = {
	name: 'Review',
	notes: 'Check details',
	tags: ['Work', 'work'],
	date: '2026-12-29',
	list: null,
	subs: [{ name: 'Prepare', done: true }]
};

beforeEach(() => {
	vi.resetAllMocks();
	commands.createTask.mockResolvedValueOnce({ id: 'root' }).mockResolvedValueOnce({ id: 'sub' });
	planner.getTaskByIdFromCache.mockReturnValue({
		id: 'root',
		title: 'Original',
		updatedAt: 3,
		scheduledDate: draft.date,
		listId: null
	});
	planner.getSubtasksFromCache.mockReturnValue([]);
});

it('deletes a task through the command bus and restores it on undo', async () => {
	await expect(remove('root', 2)).rejects.toThrow('Task changed');
	expect(commands.deleteTask).not.toHaveBeenCalled();
	const result = await remove('root', 3);
	expect(commands.deleteTask).toHaveBeenCalledWith('root');
	await result.undo();
	expect(commands.restoreTask).toHaveBeenCalledWith('root');
});

it('keeps recurring subtasks available when undoing an occurrence deletion', async () => {
	const occurrence = 'virtual:rule:2026-12-29';
	commands.materializeRecurrenceOccurrence.mockResolvedValue({ id: 'instance' });
	const result = await remove(occurrence, 3);
	expect(commands.materializeRecurrenceOccurrence).toHaveBeenCalledWith('rule', '2026-12-29');
	expect(commands.updateTask).toHaveBeenCalledWith('instance', { isSkipped: true });
	await result.undo();
	expect(commands.updateTask).toHaveBeenCalledWith('instance', { isSkipped: false });
});

it('saves tags, notes and completed children and undoes the new parent', async () => {
	const result = await save(draft);
	expect(commands.createTask).toHaveBeenCalledWith(
		expect.objectContaining({
			notes: draft.notes,
			tags: ['Work'],
			scheduledDate: draft.date
		})
	);
	expect(commands.createTask).toHaveBeenCalledWith({ parentId: 'root', title: 'Prepare' });
	expect(commands.toggleTask).toHaveBeenCalledWith('sub', true);
	await result.undo();
	expect(commands.deleteTask).toHaveBeenCalledWith('root');
});

it('rolls back a partially created task when a subtask fails', async () => {
	commands.toggleTask.mockRejectedValueOnce(new Error('write failed'));
	await expect(save(draft)).rejects.toThrow('write failed');
	expect(commands.deleteTask).toHaveBeenCalledWith('root');
});

it('protects children added after the editor opened', async () => {
	planner.getSubtasksFromCache.mockReturnValue([{ id: 'remote', title: 'New' }]);
	await expect(save({ ...draft, id: 'root', version: 3, originalSubs: [] })).rejects.toThrow(
		'Subtasks changed'
	);
	expect(commands.deleteTask).not.toHaveBeenCalled();
	expect(commands.updateTask).not.toHaveBeenCalled();
});

it('preserves existing child identity and restores its title on undo', async () => {
	planner.getSubtasksFromCache.mockReturnValue([{ id: 'sub', title: 'Old', completed: true }]);
	const result = await save({
		...draft,
		id: 'root',
		version: 3,
		originalSubs: [{ id: 'sub', name: 'Old', done: true }],
		subs: [{ ...draft.subs[0], id: 'sub' }]
	});
	expect(commands.createTask).not.toHaveBeenCalled();
	expect(commands.updateTask).toHaveBeenCalledWith('sub', { title: 'Prepare' });
	await result.undo();
	expect(commands.updateTask).toHaveBeenCalledWith('sub', { title: 'Old' });
});

it('restores a moved series occurrence and removes its skip marker on undo', async () => {
	planner.getTaskByIdFromCache.mockReturnValue({
		id: 'virtual',
		recurrenceId: 'rule',
		occurrenceDate: draft.date,
		scheduledDate: draft.date,
		startMinute: 600,
		sortOrder: 4
	});
	const result = { id: 'real', updatedAt: 10 };
	planner.moveTaskToList.mockResolvedValue(result);
	commands.getTaskById.mockResolvedValue(result);
	commands.listWeekTasks.mockResolvedValue([
		{ id: 'marker', recurrenceId: 'rule', occurrenceDate: draft.date, isSkipped: true }
	]);
	const action = await move('virtual', { list: 'inbox', date: null });
	await action.undo();
	expect(commands.moveTask).toHaveBeenCalledWith(
		'real',
		expect.objectContaining({ scheduledDate: draft.date, startMinute: 600, sortOrder: 4 })
	);
	expect(commands.deleteTask).toHaveBeenCalledWith('marker');
	expect(commands.updateTask).toHaveBeenCalledWith(
		'real',
		expect.objectContaining({ recurrenceId: 'rule', occurrenceDate: draft.date })
	);
});
