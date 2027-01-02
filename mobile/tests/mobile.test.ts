import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import html from '../generated.ts';
import { Drive } from '../drive.ts';

const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]);
function device() {
	const ctx = {
		window: {},
		crypto,
		TextEncoder,
		TextDecoder,
		btoa,
		atob,
		console,
		URL,
		setTimeout,
		clearTimeout,
	};
	runInNewContext(scripts[0], ctx);
	return ctx.WispCore;
}
test('local task, subtask, move, soft delete, restore and reopen', async () => {
	const core = device();
	const db = await core.open(null);
	const { cmd } = db;
	const list = await cmd.createList({ title: 'Studio' });
	const task = await cmd.createTask({ title: 'Sketch', listId: list.id });
	const step = await cmd.createTask({ title: 'Pencil', parentId: task.id });
	await cmd.moveTask(task.id, {
		type: 'day',
		scheduledDate: '2027-01-04',
		startMinute: 480,
		durationMinutes: 30,
	});
	await cmd.toggleTask(task.id, true);
	await cmd.deleteTask(task.id);
	assert.equal(await cmd.getTaskById(task.id), null);
	await cmd.restoreTask(task.id);
	const persisted = await core.open(db.read());
	const item = await persisted.cmd.getTaskById(task.id);
	assert.equal(item.listId, null);
	assert.equal(item.completed, true);
	assert.equal(item.startMinute, 480);
	assert.equal((await persisted.cmd.getTaskById(step.id)).parentId, task.id);
	assert.ok((await persisted.cmd.listPendingSyncOps(100)).length >= 6);
});
test('encrypted desktop snapshot, mobile delta, wrong passphrase and idempotent pull', async () => {
	const a = device(),
		b = device();
	const first = await a.open(null),
		second = await b.open(null);
	const files = new Map();
	const adapter = {
		list: async () => [...files.keys()].filter((x) => x.startsWith('deltas/')),
		read: async (k) => files.get(k) ?? null,
		write: async (k, v) => files.set(k, v),
		delete: async (k) => files.delete(k),
	};
	const task = await first.cmd.createTask({ title: 'Cross-device', scheduledDate: '2027-01-04' });
	const passphrase = 'unit-test-only';
	await a.runSyncCycle(adapter, { commands: first.cmd, passphrase });
	assert.ok(files.has('snapshots/latest.wtd'));
	const deltas = await adapter.list();
	await assert.rejects(a.verifyDrive(deltas, adapter, ''));
	await assert.rejects(a.verifyDrive(deltas, adapter, 'wrong'));
	await a.verifyDrive(deltas, adapter, passphrase);
	await assert.rejects(
		b.runSyncCycle(adapter, { commands: second.cmd, direction: 'download', passphrase: 'wrong' }),
	);
	const pull = { commands: second.cmd, direction: 'download', passphrase };
	await b.runSyncCycle(adapter, pull);
	assert.equal((await second.cmd.getTaskById(task.id)).title, 'Cross-device');
	await second.cmd.toggleTask(task.id, true);
	await b.runSyncCycle(adapter, { ...pull, direction: 'upload' });
	await a.runSyncCycle(adapter, { commands: first.cmd, passphrase, direction: 'download' });
	assert.equal((await first.cmd.getTaskById(task.id)).completed, true);
	assert.equal((await b.runSyncCycle(adapter, pull)).pulledOps, 0);
});
test('Drive polling detects in-place snapshot updates and ignores listing order', async (t) => {
	const snapshot = { name: 'snapshots/latest.wtd', id: 'same', version: '1' };
	const delta = { name: 'deltas/abc/1800000000000-aabbcc.wtd', id: 'new', version: '1' };
	const files = [snapshot, delta];
	t.mock.method(globalThis, 'fetch', async (url) => {
		assert.match(url, /files\(id,name,version\)/);
		return Response.json({ files });
	});
	const api = new Drive(async () => 'test-only');
	const initial = await api.refresh();
	files.reverse();
	assert.equal((await api.refresh()).revision, initial.revision);
	snapshot.version = '2';
	assert.notEqual((await api.refresh()).revision, initial.revision);
});

test('Drive uses private appDataFolder, pagination and append-only deltas', async (t) => {
	const calls = [];
	const path = 'deltas/abc/1800000000000-aabbcc.wtd';
	t.mock.method(globalThis, 'fetch', async (url, init) => {
		calls.push({ url, init });
		return Response.json(
			[
				{ files: [], nextPageToken: 'page2' },
				{ files: [{ name: 'snapshots/latest.wtd', id: 'snapshot' }] },
				{ id: 'delta' },
			][calls.length - 1],
		);
	});
	const api = new Drive(async () => 'test-only');
	assert.deepEqual((await api.refresh()).paths, ['snapshots/latest.wtd']);
	assert.match(calls[1].url, /pageToken=page2/);
	await api.append(path, '{"version":1}');
	assert.match(calls[2].init.body, /appDataFolder/);
	assert.equal(calls[2].init.headers.Authorization, 'Bearer test-only');
	await assert.rejects(api.append(path, 'duplicate'));
	await assert.rejects(api.append('snapshots/latest.wtd', 'overwrite'));
});
test('mobile editor keeps hidden tags and moves subtasks with their parent', async () => {
	const core = device();
	await assert.rejects(core.open('{"invalid":true}'));
	const { cmd } = await core.open(null);
	const list = await cmd.createList({ title: 'Errands' });
	const ctx = { lists: { [list.id]: list.title } };
	runInNewContext(
		scripts.find((s) => s.includes('async function saveTask(')),
		ctx,
	);
	const draft = {
		place: '2027-01-04',
		title: 'Coffee',
		notes: 'Dark roast',
		time: '09:45',
		duration: 45,
		tag: 'Groceries',
		extraTags: ['Home'],
		subs: [{ text: 'Check supplies', done: true }],
	};
	const id = await ctx.saveTask(cmd, draft, null);
	assert.equal((await cmd.getTaskById(id)).startMinute, 585);
	const child = draft.subs[0].id;
	assert.equal((await cmd.getTaskById(child)).completed, true);
	await ctx.saveTask(cmd, { ...draft, id, place: list.id }, draft);
	const moved = await cmd.getTaskById(id);
	assert.equal(moved.listId, list.id);
	assert.equal(moved.scheduledDate, null);
	assert.equal(moved.startMinute, null);
	assert.equal(moved.tags.length, 2);
	assert.equal((await cmd.getTaskById(child)).listId, null);
	await assert.rejects(cmd.createTask({ parentId: child, title: 'Third level' }));
});
