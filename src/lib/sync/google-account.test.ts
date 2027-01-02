import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { runSyncCycle } from './engine';
import { authorizeGoogleDrive, signInWithGoogle } from './google-drive-adapter';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('./engine', () => ({
	runSyncCycle: vi.fn(async () => ({ syncedAt: 1, pulledOps: 0, appliedSnapshot: false }))
}));
vi.mock('$lib/commands', () => ({
	commands: { countPendingSyncOps: async () => 0 },
	registerMutationListener: vi.fn()
}));

const profile = { sub: 'account-one', email: 'one@example.org' };
const configKey = 'weektodo_sync_config';
const request = vi.mocked(invoke);
const response = (data: object) => ({
	status: 200, body: Array.from(new TextEncoder().encode(JSON.stringify(data)))
});

function grant(sub = profile.sub, verified = true) {
	request.mockResolvedValueOnce({ code: 'test-code', redirect_uri: 'http://127.0.0.1:5050' })
		.mockResolvedValueOnce(response({ access_token: 'test-access', refresh_token: 'test-refresh' }))
		.mockResolvedValueOnce(response({ ...profile, sub, email_verified: verified }));
}

async function store() {
	return (await import('$lib/stores/sync.svelte')).syncStore;
}

beforeEach(() => {
	vi.resetModules();
	vi.clearAllMocks();
	request.mockReset();
	const saved = new Map<string, string>();
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => saved.get(key) ?? null,
		setItem: (key: string, value: string) => saved.set(key, value),
		removeItem: (key: string) => saved.delete(key)
	});
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Optional Google account', () => {
	it('waits for a direction after Google consent', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		grant();
		expect(await sync.signInAndSync()).toBe(true);
		expect(sync.enabled).toBe(true);
		expect(sync.profile).toEqual(profile);
		expect(sync.autoSyncEnabled).toBe(false);
		expect(runSyncCycle).not.toHaveBeenCalled();
		await sync.syncNow('download');
		expect(runSyncCycle).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({direction: 'download'}));
		expect(request.mock.calls[0][1]).toMatchObject({
			authUrlTemplate: expect.stringContaining('drive.appdata')
		});
	});

	it('polls Drive only when enabled and notices a replaced snapshot with the same file ID', async () => {
		const sync = await store();
		grant();
		await sync.connectGoogleDrive('desktop', '', '');
		await sync.pollDrive();
		expect(runSyncCycle).not.toHaveBeenCalled();
		vi.useFakeTimers();
		try {
			sync.setGoogleAutoSync(true);
			await vi.advanceTimersByTimeAsync(1200);
			expect(runSyncCycle).toHaveBeenCalledTimes(1);
			for (const version of ['1', '1', '2']) {
				request.mockResolvedValueOnce(response({
					files: [{ name: 'snapshots/latest.wtd', id: 'same', version }]
				}));
				await sync.pollDrive();
			}
			expect(runSyncCycle).toHaveBeenCalledTimes(3);
			sync.setGoogleAutoSync(false);
			await sync.pollDrive();
			expect(runSyncCycle).toHaveBeenCalledTimes(3);
		} finally {
			vi.useRealTimers();
		}
	});

	it('does not upload after the user cancels the account flow', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		grant();
		const pending = sync.signInAndSync();
		sync.cancelSignIn();
		expect(await pending).toBe(false);
		expect(sync.profile).toBeNull();
		expect(sync.isSyncing).toBe(false);
		expect(runSyncCycle).not.toHaveBeenCalled();
	});

	it('queues saved changes when automatic sync is enabled and keeps manual sync available', async () => {
		const sync = await store();
		grant();
		await sync.connectGoogleDrive('desktop', '', '');
		vi.useFakeTimers();
		sync.setGoogleAutoSync(true);
		try {
			sync.notifyLocalMutation();
			sync.notifyLocalMutation();
			await vi.advanceTimersByTimeAsync(5000);
			expect(runSyncCycle).toHaveBeenCalledTimes(1);
			sync.notifyLocalMutation();
			sync.setGoogleAutoSync(false);
			sync.notifyLocalMutation();
			await vi.advanceTimersByTimeAsync(5000);
			expect(runSyncCycle).toHaveBeenCalledTimes(1);
			await sync.syncNow();
			expect(runSyncCycle).toHaveBeenCalledTimes(2);
			expect((await store()).googleAutoSync).toBe(false);
			sync.setGoogleAutoSync(true);
			await vi.advanceTimersByTimeAsync(5000);
			expect(runSyncCycle).toHaveBeenCalledTimes(3);
		} finally {
			vi.useRealTimers();
		}
	});

	it('keeps reconnect and passphrase changes idle and cancels queued uploads for download only', async () => {
		const sync = await store();
		grant();
		await sync.connectGoogleDrive('desktop', '', '');
		sync.signOut();
		grant();
		await sync.connectGoogleDrive('desktop', '', '');
		await sync.configureGoogleDrivePassphrase('private');
		expect(runSyncCycle).not.toHaveBeenCalled();
		vi.useFakeTimers();
		try {
			sync.setGoogleAutoSync(true);
			await sync.syncNow('download');
			await vi.advanceTimersByTimeAsync(6000);
			expect(runSyncCycle).toHaveBeenCalledTimes(1);
			expect(sync.autoSyncEnabled).toBe(false);
		} finally {
			vi.useRealTimers();
		}
	});

	it('opens an offline planner without invoking OAuth', async () => {
		const sync = await store();
		expect(sync.profile).toBeNull();
		expect(sync.enabled).toBe(false);
		expect(request).not.toHaveBeenCalled();
	});

	it('uses the desktop callback and PKCE without Drive permissions for identity', async () => {
		grant();
		expect(await signInWithGoogle('desktop')).toEqual(profile);
		const args = request.mock.calls[0][1] as { authUrlTemplate: string; expectedState: string };
		const query = new URL(args.authUrlTemplate).searchParams;
		expect(query.get('prompt')).toBe('select_account');
		expect(query.get('scope')).toBe('openid email');
		expect(query.get('state')).toBe(args.expectedState);
		expect(query.get('code_challenge_method')).toBe('S256');
		expect(request.mock.calls[2][1]).toMatchObject({
			url: 'https://openidconnect.googleapis.com/v1/userinfo',
			headers: [['Authorization', 'Bearer test-access']]
		});
	});

	it('rejects an unverified email', async () => {
		grant(profile.sub, false);
		await expect(signInWithGoogle('desktop')).rejects.toThrow('verified');
	});

	it('does not accept a partial Drive grant', async () => {
		request.mockResolvedValueOnce({ code: 'test', redirect_uri: 'http://127.0.0.1:5050' })
			.mockResolvedValueOnce(response({ access_token: 'test', scope: 'openid email' }));
		await expect(authorizeGoogleDrive('desktop')).rejects.toThrow('app data access');
	});

	it('remembers a local profile without storing login tokens or syncing', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		grant();
		expect(await sync.signIn()).toBe(true);
		expect(sync.isGoogleConnected).toBe(false);
		expect(runSyncCycle).not.toHaveBeenCalled();
		expect(localStorage.getItem(configKey)).not.toContain('test-access');
		expect(localStorage.getItem(configKey)).not.toContain('test-refresh');
		vi.resetModules();
		expect((await store()).profile).toEqual(profile);
	});

	it('ignores a late response after choosing offline', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		grant();
		const pending = sync.signIn();
		sync.cancelSignIn();
		expect(await pending).toBe(false);
		expect(sync.profile).toBeNull();
		expect(sync.signingIn).toBe(false);
	});

	it('leaves local data intact when authorization fails', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		request.mockRejectedValueOnce(new Error('denied'));
		expect(await sync.signIn()).toBe(false);
		expect(sync.accountError).toBeTruthy();
		expect(sync.profile).toBeNull();
		expect(runSyncCycle).not.toHaveBeenCalled();
	});

	it('blocks cross-account uploads before starting sync', async () => {
		const sync = await store();
		sync.gdriveClientId = 'desktop';
		grant();
		await sync.signIn();
		grant('other');
		expect(await sync.connectGoogleDrive('desktop', '', '')).toBe(false);
		expect(sync.profile).toEqual(profile);
		expect(sync.isGoogleConnected).toBe(false);
		expect(runSyncCycle).not.toHaveBeenCalled();
	});

	it('clears Drive credentials on sign-out and retains the planner ownership guard', async () => {
		const sync = await store();
		grant();
		expect(await sync.connectGoogleDrive('desktop', '', 'demo')).toBe(true);
		expect(runSyncCycle).toHaveBeenCalledTimes(0);
		sync.signOut();
		expect(sync.enabled).toBe(false);
		expect(sync.isGoogleConnected).toBe(false);
		expect(sync.profile).toBeNull();
		expect(localStorage.getItem(configKey)).not.toContain('test-refresh');
		expect(localStorage.getItem(configKey)).not.toContain('test-access');
		expect(await sync.syncNow()).toBe(false);
		vi.resetModules();
		grant('other');
		expect(await (await store()).connectGoogleDrive('desktop', '', '')).toBe(false);
		expect(runSyncCycle).toHaveBeenCalledTimes(0);
	});
});
