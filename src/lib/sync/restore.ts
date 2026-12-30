import type { AppCommands } from '$lib/commands';
import type { PlannerImage, SyncSnapshotPayload } from '$lib/db';
import { createLocalBackupSyncOps } from '$lib/db/local/backup-sync';
import { nowUtcMs } from '$lib/domain/id';
import { validateTaskInvariants } from '$lib/domain/validation';
import type { SyncOp } from '$lib/domain/types';
import { decodeSyncPayload } from './crypto';
import type { SyncDeltaFile, SyncProgress } from './engine';
import type { SyncAdapter } from './types';

const invalid = 'Drive data is incomplete or invalid. Your planner was not replaced.';
const keys = ['sync_applied_files', 'sync_last_snapshot_ts', 'sync_deltas_since_snapshot', 'sync_last_synced_at'];

function validate(snapshot: SyncSnapshotPayload) {
	if (snapshot.version !== 1 || !Number.isFinite(snapshot.exportedAt) || !snapshot.deviceId) {
		throw new Error(invalid);
	}
	for (const rows of [snapshot.spaces, snapshot.lists, snapshot.recurrenceRules, snapshot.tasks]) {
		if (!Array.isArray(rows) || new Set(rows.map(row => row.id)).size !== rows.length) {
			throw new Error(invalid);
		}
		for (const row of rows) {
			if (!row.id || typeof row.title !== 'string' || !Number.isFinite(row.updatedAt) ||
				(row.deletedAt !== null && !Number.isFinite(row.deletedAt))) throw new Error(invalid);
		}
	}
	const tasks = new Map(snapshot.tasks.map(task => [task.id, task]));
	const lists = new Set(snapshot.lists.map(list => list.id));
	const spaces = new Set(snapshot.spaces.map(space => space.id));
	const rules = new Set(snapshot.recurrenceRules.map(rule => rule.id));
	for (const list of snapshot.lists) {
		if (list.spaceId && !spaces.has(list.spaceId)) throw new Error(invalid);
	}
	for (const row of [...snapshot.tasks, ...snapshot.recurrenceRules]) {
		if ((row.linkedListId && !lists.has(row.linkedListId)) ||
			(row.linkedSpaceId && !spaces.has(row.linkedSpaceId))) throw new Error(invalid);
	}
	for (const task of snapshot.tasks) {
		if ((task.parentId && !tasks.has(task.parentId)) || (task.listId && !lists.has(task.listId)) ||
			(task.recurrenceId && !rules.has(task.recurrenceId))) throw new Error(invalid);
		if (task.deletedAt === null) validateTaskInvariants(task, tasks.get(task.parentId ?? '') ?? null);
	}
}

async function capture(cmd: AppCommands): Promise<PlannerImage> {
	const pending = await cmd.listPendingSyncOps(2147483647);
	const snapshot = await cmd.exportSyncSnapshot();
	const meta: Record<string, string> = {};
	for (const key of keys) meta[key] = (await cmd.getMeta(key)) ?? (key === keys[0] ? '[]' : '0');
	return { pending, snapshot, meta };
}

export async function recoverPlanner(cmd: AppCommands) {
	const raw = await cmd.getMeta('planner_backup');
	if (!raw) throw new Error('No local restore backup was found.');
	const image: PlannerImage = JSON.parse(raw);
	validate(image.snapshot);
	await cmd.replacePlanner(image, await capture(cmd));
	return Number(image.meta.sync_last_synced_at) || null;
}

export async function restoreFromCloud(
	adapter: SyncAdapter, cmd: AppCommands, passphrase: string | null,
	report?: (progress: SyncProgress) => void
) {
	const backup = await capture(cmd);
	report?.({ phase: 'reading_snapshot' });
	const bytes = await adapter.read('snapshots/latest.wtd');
	if (!bytes) throw new Error('No full Drive snapshot found. Use Download only to merge available changes.');
	const snapshot = await decodeSyncPayload<SyncSnapshotPayload>(bytes, passphrase);
	validate(snapshot);
	// Replay in memory, including this device's uploads. Never touch the live planner during download.
	const state = { ...snapshot, oplog: [] };
	const staged = createLocalBackupSyncOps({
		getState: () => state, persist() {}, recordOp() {}, nextOrder: () => 0
	});
	const listChanges = async () => (await adapter.list('deltas')).filter(path => path.endsWith('.wtd')).sort();
	const paths = await listChanges();
	if (new Set(paths).size !== paths.length) throw new Error(invalid);
	const ops: SyncOp[] = [];
	for (const [i, path] of paths.entries()) {
		report?.({ phase: 'applying_delta', current: i + 1, total: paths.length });
		const data = await adapter.read(path);
		if (!data) throw new Error(invalid);
		const delta = await decodeSyncPayload<SyncDeltaFile>(data, passphrase);
		if (delta.version !== 1 || !Array.isArray(delta.ops)) throw new Error(invalid);
		for (const op of delta.ops) {
			const row = JSON.parse(op.payloadJson);
			if (!['space', 'list', 'task', 'recurrence_rule'].includes(op.entity) ||
				!['delete', 'upsert'].includes(op.action) || !op.entityId || row.id !== op.entityId ||
				!Number.isFinite(op.action === 'delete' ? row.deletedAt : row.updatedAt)) throw new Error(invalid);
			ops.push(op);
		}
	}
	// Another device can replace the snapshot and prune deltas while we read them.
	const latest = await adapter.read('snapshots/latest.wtd');
	if (!latest || latest.length !== bytes.length || latest.some((byte, i) => byte !== bytes[i]) ||
		JSON.stringify(paths) !== JSON.stringify(await listChanges())) {
		throw new Error('Drive changed during restore. Try again.');
	}
	await staged.applyRemoteSyncOps(ops);
	validate(snapshot);
	if (![...snapshot.tasks, ...snapshot.lists, ...snapshot.spaces, ...snapshot.recurrenceRules]
		.some(row => row.deletedAt === null)) throw new Error('Drive has no active planner data. Restore cancelled.');
	const syncedAt = nowUtcMs();
	await cmd.replacePlanner({
		snapshot, pending: [], meta: {
			sync_applied_files: JSON.stringify(paths), sync_last_snapshot_ts: String(snapshot.exportedAt),
			sync_deltas_since_snapshot: String(paths.length), sync_last_synced_at: String(syncedAt)
		}
	}, backup);
	return { pulledOps: ops.length, pushedOps: 0, appliedSnapshot: true, syncedAt };
}
