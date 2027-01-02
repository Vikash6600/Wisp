import { createCommandBus } from '$lib/commands';
import { LocalRepository } from '$lib/db/local-repository';
import { decodeSyncPayload } from '$lib/sync/crypto';
// A pull skips our own deltas. Check the remote encryption mode even on a single-device Drive.
export async function verifyDrive(files, adapter, passphrase) {
	if (!files.length || files.includes('snapshots/latest.wtd')) return;
	const path = files[0];
	const bytes = await adapter.read(path);
	if (!bytes) throw Error('Drive changed during sync. Retry.');
	const file = await decodeSyncPayload(bytes, passphrase);
	if (file?.version !== 1 || !Array.isArray(file.ops)) throw Error('Unsupported Wisp data in Drive.');
}
export { runSyncCycle } from '$lib/sync/engine';
export async function open(raw) {
	if (raw != null) {
		const stored = JSON.parse(raw);
		if (!stored.deviceId || !Array.isArray(stored.tasks) || !Array.isArray(stored.oplog))
			throw Error('Invalid planner storage. The original data was left untouched.');
	}
	let value = raw;
	window.wispStorage = {
		getItem: () => value,
		setItem: (_, next) => {
			value = next;
		},
	};
	const repo = new LocalRepository();
	await repo.init();
	const cmd = createCommandBus({ getRepo: async () => repo });
	return { cmd, read: () => value };
}
