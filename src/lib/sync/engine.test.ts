import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCommandBus } from '$lib/commands';
import { LocalRepository } from '$lib/db/local-repository';
import { encodeSyncPayload } from './crypto';
import { runSyncCycle } from './engine';
import { recoverPlanner } from './restore';
import type { SyncAdapter } from './types';

function createMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
		get length() {
			return store.size;
		},
		clear() {
			store.clear();
		},
		getItem(key: string) {
			return store.get(key) ?? null;
		},
		key(index: number) {
			return Array.from(store.keys())[index] ?? null;
		},
		removeItem(key: string) {
			store.delete(key);
		},
		setItem(key: string, value: string) {
			store.set(key, String(value));
		}
	};
}

class MemorySyncAdapter implements SyncAdapter {
	readonly id = 'memory';
	readonly files = new Map<string, Uint8Array>();

	async list(prefix: string): Promise<string[]> {
		const norm = prefix.replace(/\/+$/, '');
		return Array.from(this.files.keys())
			.filter((path) => path === norm || path.startsWith(`${norm}/`))
			.sort();
	}

	async read(path: string): Promise<Uint8Array | null> {
		return this.files.get(path) ?? null;
	}

	async write(path: string, data: Uint8Array): Promise<void> {
		this.files.set(path, data);
	}

	async delete(path: string): Promise<void> {
		this.files.delete(path);
	}
}

async function createIsolatedDevice() {
	globalThis.localStorage.clear();
	const repo = new LocalRepository();
	await repo.init();
	const cmd = createCommandBus({ getRepo: async () => repo });
	return { repo, cmd };
}

describe('sync engine (runSyncCycle)', () => {
	const originalLocalStorage = globalThis.localStorage;

	beforeEach(() => {
		Object.defineProperty(globalThis, 'localStorage', {
			value: createMemoryStorage(),
			configurable: true,
			writable: true
		});
	});

	afterEach(() => {
		if (originalLocalStorage === undefined) {
			delete (globalThis as { localStorage?: Storage }).localStorage;
		} else {
			Object.defineProperty(globalThis, 'localStorage', {
				value: originalLocalStorage,
				configurable: true,
				writable: true
			});
		}
	});

	it('restores this device’s snapshot and subsequent uploads without leaking offline edits', async () => {
		const adapter = new MemorySyncAdapter();
		const { cmd } = await createIsolatedDevice();
		const scheduledDate = '2026-12-08';
		await cmd.createTask({ title: 'Snapshot', scheduledDate });
		await runSyncCycle(adapter, { commands: cmd });
		await cmd.createTask({ title: 'Uploaded later', scheduledDate });
		await runSyncCycle(adapter, { commands: cmd, direction: 'upload' });
		await cmd.createTask({ title: 'Offline', scheduledDate });
		const remote = [...adapter.files.entries()];
		const titles = async () => (await cmd.exportBackup()).tasks.map(t => t.title).sort();
		await runSyncCycle(adapter, { commands: cmd, direction: 'restore' });
		expect(await titles()).toEqual(['Snapshot', 'Uploaded later']);
		expect(await cmd.countPendingSyncOps()).toBe(0);
		await recoverPlanner(cmd);
		expect(await titles()).toEqual(['Offline', 'Snapshot', 'Uploaded later']);
		expect(await cmd.countPendingSyncOps()).toBe(1);
		expect([...adapter.files.entries()]).toEqual(remote);
	});

	it('retains the local planner and queue on missing snapshots or corrupt deltas', async () => {
		const adapter = new MemorySyncAdapter();
		const { cmd } = await createIsolatedDevice();
		const restore = () => runSyncCycle(adapter, { commands: cmd, direction: 'restore' });
		await cmd.createTask({ title: 'Local', scheduledDate: '2026-12-08' });
		await expect(restore()).rejects.toThrow('No full Drive snapshot');
		await adapter.write('snapshots/latest.wtd', await encodeSyncPayload(await cmd.exportSyncSnapshot(), null));
		await adapter.write('deltas/broken.wtd', new Uint8Array([0]));
		await expect(restore()).rejects.toThrow();
		expect(await cmd.countPendingSyncOps()).toBe(1);
		expect(await cmd.getMeta('planner_backup')).toBeNull();
		expect((await cmd.exportBackup()).tasks[0].title).toBe('Local');
	});

	it('does not replace the planner if the cloud copy is empty or local edits arrive mid-restore', async () => {
		const adapter = new MemorySyncAdapter();
		const { cmd } = await createIsolatedDevice();
		const path = 'snapshots/latest.wtd';
		const restore = () => runSyncCycle(adapter, { commands: cmd, direction: 'restore' });
		await adapter.write(path, await encodeSyncPayload(await cmd.exportSyncSnapshot(), null));
		const scheduledDate = '2026-12-08';
		await cmd.createTask({ title: 'Before', scheduledDate });
		await expect(restore()).rejects.toThrow('no active planner data');
		await adapter.write(path, await encodeSyncPayload(await cmd.exportSyncSnapshot(), null));
		const list = adapter.list.bind(adapter);
		let changed = false;
		adapter.list = async prefix => {
			if (!changed) await cmd.createTask({ title: 'During', scheduledDate });
			changed = true;
			return list(prefix);
		};
		await expect(restore()).rejects.toThrow('planner changed');
		expect(await cmd.countPendingSyncOps()).toBe(2);
		expect(await cmd.getMeta('planner_backup')).toBeNull();
	});

	it('uploads only local changes and downloads without sending pending edits', async () => {
		const adapter = new MemorySyncAdapter();
		const deviceA = await createIsolatedDevice();
		const deviceB = await createIsolatedDevice();
		const date = '2026-12-08';
		const local = await deviceA.cmd.createTask({ title: 'From A', scheduledDate: date });
		await deviceB.cmd.createTask({ title: 'From B', scheduledDate: date });

		const upload = await runSyncCycle(adapter, { commands: deviceA.cmd, direction: 'upload' });
		expect(upload).toMatchObject({ pushedOps: 1, pulledOps: 0, appliedSnapshot: false });
		expect([...adapter.files.keys()].every((name) => name.startsWith('deltas/'))).toBe(true);
		expect(await deviceA.cmd.countPendingSyncOps()).toBe(0);

		const remoteBeforeDownload = [...adapter.files.entries()];
		const download = await runSyncCycle(adapter, { commands: deviceB.cmd, direction: 'download' });
		expect(download).toMatchObject({ pushedOps: 0, pulledOps: 1 });
		expect(await deviceB.cmd.countPendingSyncOps()).toBe(1);
		expect([...adapter.files.entries()]).toEqual(remoteBeforeDownload);

		await runSyncCycle(adapter, { commands: deviceB.cmd, direction: 'upload' });
		await deviceA.cmd.deleteTask(local.id);
		await runSyncCycle(adapter, { commands: deviceA.cmd, direction: 'upload' });
		const deletion = await runSyncCycle(adapter, { commands: deviceB.cmd, direction: 'download' });
		expect(deletion).toMatchObject({ pushedOps: 0, pulledOps: 1 });
	});

	it('performs a two-device encrypted sync roundtrip including cascaded subtask deletions', async () => {
		const adapter = new MemorySyncAdapter();
		const passphrase = 'shared-e2ee-passphrase';
		const devA = await createIsolatedDevice();
		const devB = await createIsolatedDevice();

		const listA = await devA.cmd.createList({ title: 'Projects' });
		const taskA = await devA.cmd.createTask({ title: 'Ship v3', listId: listA.id });
		const subA = await devA.cmd.createTask({ title: 'Run tests', parentId: taskA.id });

		const pushA = await runSyncCycle(adapter, { passphrase, commands: devA.cmd });
		expect(pushA.pushedOps).toBe(3);

		const pullB = await runSyncCycle(adapter, { passphrase, commands: devB.cmd });
		expect(pullB.appliedSnapshot).toBe(true);
		const listsB = await devB.cmd.listAllLists();
		expect(listsB.map((l) => l.title)).toEqual(['Projects']);
		const tasksB = await devB.cmd.listTasksForLists([listA.id]);
		expect(tasksB.map((t) => t.id)).toEqual(expect.arrayContaining([taskA.id, subA.id]));

		// Delete parent task on device A -> subtask deletion must also sync to device B
		await devA.cmd.deleteTask(taskA.id);
		const pushDeleteA = await runSyncCycle(adapter, { passphrase, commands: devA.cmd });
		expect(pushDeleteA.pushedOps).toBe(2);

		const pullDeleteB = await runSyncCycle(adapter, { passphrase, commands: devB.cmd });
		expect(pullDeleteB.pulledOps).toBe(2);
		const tasksBAfterDelete = await devB.cmd.listTasksForLists([listA.id]);
		expect(tasksBAfterDelete).toEqual([]);
	});

	it('pushes more than 500 pending ops across multiple delta batches in a single cycle', async () => {
		const adapter = new MemorySyncAdapter();
		const devA = await createIsolatedDevice();

		for (let i = 0; i < 520; i++) {
			await devA.cmd.createTask({
				title: `Task ${i}`,
				scheduledDate: '2026-12-08'
			});
		}
		expect(await devA.cmd.countPendingSyncOps()).toBe(520);

		const res = await runSyncCycle(adapter, { commands: devA.cmd });
		expect(res.pushedOps).toBe(520);
		expect(await devA.cmd.countPendingSyncOps()).toBe(0);

		const deltaFiles = await adapter.list('deltas');
		expect(deltaFiles.length).toBe(2);
	});

	it('skips delta files older than lastSnapshotTs even when sync_applied_files is empty', async () => {
		const adapter = new MemorySyncAdapter();
		const devA = await createIsolatedDevice();
		const devB = await createIsolatedDevice();

		// Push initial snapshot from A
		await devA.cmd.createTask({ title: 'From snapshot', scheduledDate: '2026-12-08' });
		await runSyncCycle(adapter, { commands: devA.cmd });

		// Inject a stale remote delta from another device with timestamp < snapshot exportedAt
		const staleDeltaBytes = await encodeSyncPayload(
			{
				version: 1,
				deviceId: 'old-device',
				createdAt: 1_000_000_000_000,
				ops: [
					{
						opId: 'stale-op-1',
						entity: 'space',
						entityId: 'stale-space',
						action: 'upsert',
						payloadJson: JSON.stringify({
							id: 'stale-space',
							title: 'Should Be Skipped',
							color: null,
							icon: null,
							sortOrder: 1000,
							isArchived: false,
							updatedAt: 1_000_000_000_000,
							deletedAt: null
						}),
						hlcTimestamp: '1000000000000:0:old-device',
						deviceId: 'old-device',
						syncedAt: null
					}
				]
			},
			null
		);
		await adapter.write('deltas/old-device/1000000000000-abcdef.wtd', staleDeltaBytes);

		const resB = await runSyncCycle(adapter, { commands: devB.cmd });
		expect(resB.appliedSnapshot).toBe(true);
		const spacesB = await devB.cmd.listSpaces();
		expect(spacesB.some((s) => s.id === 'stale-space')).toBe(false);
	});

	it('fails when receiving a plaintext remote delta while passphrase is configured', async () => {
		const adapter = new MemorySyncAdapter();
		const devA = await createIsolatedDevice();
		const devB = await createIsolatedDevice();

		await devA.cmd.createTask({ title: 'Plaintext leak', scheduledDate: '2026-12-08' });
		await runSyncCycle(adapter, { passphrase: null, commands: devA.cmd });

		await expect(
			runSyncCycle(adapter, { passphrase: 'strict-e2ee-passphrase', commands: devB.cmd })
		).rejects.toThrow(/E2EE|cifrado/i);
	});
});
