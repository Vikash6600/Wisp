import { commands, registerMutationListener } from '$lib/commands';
import { recoverPlanner } from '$lib/sync/restore';
import { runSyncCycle, type SyncDirection, type SyncProgress } from '$lib/sync/engine';
import {
	authorizeGoogleDrive,
	signInWithGoogle,
	type GoogleProfile,
	DEFAULT_GOOGLE_CLIENT_ID,
	DEFAULT_GOOGLE_CLIENT_SECRET,
	GoogleDriveSyncAdapter
} from '$lib/sync/google-drive-adapter';
import { LocalFolderSyncAdapter } from '$lib/sync/local-folder-adapter';
import type { SyncAdapter } from '$lib/sync/types';
import { testWebDavConnection, WebDavSyncAdapter } from '$lib/sync/webdav-adapter';

export type SyncProviderId = 'local_folder' | 'webdav' | 'google_drive';

interface StoredSyncConfig {
	profile: GoogleProfile | null;
	driveOwner: string;
	enabled: boolean;
	googleAutoSync: boolean;
	provider: SyncProviderId | null;
	folderPath: string;
	webdavUrl: string;
	webdavUsername: string;
	webdavPassword: string;
	gdriveClientId: string;
	gdriveClientSecret: string;
	gdriveAccessToken: string;
	gdriveRefreshToken: string;
	gdriveExpiresAt: number;
}

const CONFIG_KEY = 'weektodo_sync_config';
const PASSPHRASE_KEY = 'weektodo_sync_passphrase';
const META_LAST_SYNCED_AT = 'sync_last_synced_at';

function defaultConfig(): StoredSyncConfig {
	return {
		profile: null,
		driveOwner: '',
		enabled: false,
		googleAutoSync: true,
		provider: null,
		folderPath: '',
		webdavUrl: '',
		webdavUsername: '',
		webdavPassword: '',
		gdriveClientId: DEFAULT_GOOGLE_CLIENT_ID,
		gdriveClientSecret: DEFAULT_GOOGLE_CLIENT_SECRET,
		gdriveAccessToken: '',
		gdriveRefreshToken: '',
		gdriveExpiresAt: 0
	};
}

function readStoredConfig(): StoredSyncConfig {
	const base = defaultConfig();
	if (typeof localStorage === 'undefined') return base;
	const raw = localStorage.getItem(CONFIG_KEY);
	if (!raw) return base;
	try {
		const parsed = JSON.parse(raw) as Partial<StoredSyncConfig>;
		const provider: SyncProviderId | null =
			parsed.provider === 'local_folder' ||
			parsed.provider === 'webdav' ||
			parsed.provider === 'google_drive'
				? parsed.provider
				: null;
		return {
			profile: typeof parsed.profile?.sub === 'string' && typeof parsed.profile.email === 'string'
				? parsed.profile : null,
			driveOwner: typeof parsed.driveOwner === 'string' ? parsed.driveOwner : '',
			enabled: Boolean(parsed.enabled),
			googleAutoSync: parsed.googleAutoSync !== false,
			provider,
			folderPath: typeof parsed.folderPath === 'string' ? parsed.folderPath : '',
			webdavUrl: typeof parsed.webdavUrl === 'string' ? parsed.webdavUrl : '',
			webdavUsername: typeof parsed.webdavUsername === 'string' ? parsed.webdavUsername : '',
			webdavPassword: typeof parsed.webdavPassword === 'string' ? parsed.webdavPassword : '',
			gdriveClientId:
				typeof parsed.gdriveClientId === 'string' && parsed.gdriveClientId
					? parsed.gdriveClientId
					: DEFAULT_GOOGLE_CLIENT_ID,
			gdriveClientSecret:
				typeof parsed.gdriveClientSecret === 'string' && parsed.gdriveClientSecret
					? parsed.gdriveClientSecret
					: DEFAULT_GOOGLE_CLIENT_SECRET,
			gdriveAccessToken:
				typeof parsed.gdriveAccessToken === 'string' ? parsed.gdriveAccessToken : '',
			gdriveRefreshToken:
				typeof parsed.gdriveRefreshToken === 'string' ? parsed.gdriveRefreshToken : '',
			gdriveExpiresAt: typeof parsed.gdriveExpiresAt === 'number' ? parsed.gdriveExpiresAt : 0
		};
	} catch {
		return base;
	}
}

function readStoredPassphrase(): string {
	if (typeof localStorage === 'undefined') return '';
	return localStorage.getItem(PASSPHRASE_KEY) ?? '';
}

class SyncStore {
	private initialConfig = readStoredConfig();
	profile = $state<GoogleProfile | null>(this.initialConfig.profile);
	private driveOwner = this.initialConfig.driveOwner;
	signingIn = $state(false);
	private attempt = 0;
	accountError = $state<string | null>(null);

	cancelSignIn() {
		this.attempt++;
		this.signingIn = false;
		this.accountError = null;
	}

	async signIn(): Promise<boolean> {
		if (this.signingIn || this.isSyncing || this.isGoogleConnected || this.profile) return false;
		const attempt = ++this.attempt;
		this.signingIn = true;
		this.accountError = null;
		try {
			const profile = await signInWithGoogle(this.gdriveClientId, this.gdriveClientSecret);
			if (attempt !== this.attempt) return false;
			this.profile = profile;
			this.persistConfig();
			return true;
		} catch {
			if (attempt === this.attempt) {
				this.profile = null;
				this.accountError = 'googleLoginFailed';
			}
			return false;
		} finally {
			if (attempt === this.attempt) this.signingIn = false;
		}
	}

	signOut() {
		if (this.isSyncing) return;
		this.cancelSignIn();
		this.profile = null;
		this.gdriveAccessToken = '';
		this.gdriveRefreshToken = '';
		this.gdriveExpiresAt = 0;
		this.lastError = null;
		if (this.provider === 'google_drive') {
			this.pendingResync = false;
			this.passphrase = '';
			this.disableSync();
		} else {
			this.persistConfig();
		}
	}

	enabled = $state<boolean>(this.initialConfig.enabled);
	googleAutoSync = $state(this.initialConfig.googleAutoSync);

	get autoSyncEnabled() {
		return this.enabled && (this.provider !== 'google_drive' || this.googleAutoSync);
	}

	setGoogleAutoSync(enabled: boolean) {
		this.googleAutoSync = enabled;
		if (!enabled && this.provider === 'google_drive') {
			if (this.debounceTimer) clearTimeout(this.debounceTimer);
			this.debounceTimer = null;
			this.pendingResync = false;
		}
		this.persistConfig();
		if (enabled && this.provider === 'google_drive') this.notifyLocalMutation();
	}
	provider = $state<SyncProviderId | null>(this.initialConfig.provider);
	folderPath = $state<string>(this.initialConfig.folderPath);

	webdavUrl = $state<string>(this.initialConfig.webdavUrl);
	webdavUsername = $state<string>(this.initialConfig.webdavUsername);
	webdavPassword = $state<string>(this.initialConfig.webdavPassword);

	gdriveClientId = $state<string>(this.initialConfig.gdriveClientId);
	gdriveClientSecret = $state<string>(this.initialConfig.gdriveClientSecret);
	gdriveAccessToken = $state<string>(this.initialConfig.gdriveAccessToken);
	gdriveRefreshToken = $state<string>(this.initialConfig.gdriveRefreshToken);
	gdriveExpiresAt = $state<number>(this.initialConfig.gdriveExpiresAt);

	passphrase = $state<string>(readStoredPassphrase());

	isSyncing = $state<boolean>(false);
	syncProgress = $state<SyncProgress | null>(null);
	lastSyncedAt = $state<number | null>(null);
	pendingOps = $state<number>(0);
	lastError = $state<string | null>(null);

	private debounceTimer: ReturnType<typeof setTimeout> | null = null;
	private onRemoteApplied: (() => Promise<void>) | null = null;
	private mutationListenerRegistered = false;
	private pendingResync = false;

	get isGoogleConnected(): boolean {
		return Boolean(this.gdriveRefreshToken || this.gdriveAccessToken);
	}

	private persistConfig() {
		if (typeof localStorage === 'undefined') return;
		const payload: StoredSyncConfig = {
			profile: this.profile,
			driveOwner: this.driveOwner,
			enabled: this.enabled,
			googleAutoSync: this.googleAutoSync,
			provider: this.provider,
			folderPath: this.folderPath,
			webdavUrl: this.webdavUrl,
			webdavUsername: this.webdavUsername,
			webdavPassword: this.webdavPassword,
			gdriveClientId: this.gdriveClientId,
			gdriveClientSecret: this.gdriveClientSecret,
			gdriveAccessToken: this.gdriveAccessToken,
			gdriveRefreshToken: this.gdriveRefreshToken,
			gdriveExpiresAt: this.gdriveExpiresAt
		};
		localStorage.setItem(CONFIG_KEY, JSON.stringify(payload));
		if (this.passphrase.trim()) {
			localStorage.setItem(PASSPHRASE_KEY, this.passphrase);
		} else {
			localStorage.removeItem(PASSPHRASE_KEY);
		}
	}

	private createAdapter(): SyncAdapter | null {
		if (this.provider === 'local_folder' && this.folderPath.trim()) {
			return new LocalFolderSyncAdapter(this.folderPath.trim());
		}
		if (this.provider === 'webdav' && this.webdavUrl.trim()) {
			return new WebDavSyncAdapter({
				baseUrl: this.webdavUrl.trim(),
				username: this.webdavUsername.trim(),
				password: this.webdavPassword
			});
		}
		if (this.provider === 'google_drive' && this.isGoogleConnected && this.gdriveClientId.trim()) {
			return new GoogleDriveSyncAdapter(
				{
					clientId: this.gdriveClientId.trim(),
					clientSecret: this.gdriveClientSecret.trim(),
					accessToken: this.gdriveAccessToken,
					refreshToken: this.gdriveRefreshToken,
					expiresAt: this.gdriveExpiresAt
				},
				(next) => {
					this.gdriveAccessToken = next.accessToken;
					this.gdriveRefreshToken = next.refreshToken;
					this.gdriveExpiresAt = next.expiresAt;
					this.persistConfig();
				}
			);
		}
		return null;
	}

	async init(onRemoteApplied: () => Promise<void>): Promise<void> {
		this.onRemoteApplied = onRemoteApplied;
		if (!this.mutationListenerRegistered) {
			this.mutationListenerRegistered = true;
			registerMutationListener(() => this.notifyLocalMutation());
		}
		this.backupAt = Number(await commands.getMeta('planner_backup_at')) || null;
		const rawLast = await commands.getMeta(META_LAST_SYNCED_AT);
		if (rawLast) {
			const ts = Number(rawLast);
			if (Number.isFinite(ts) && ts > 0) this.lastSyncedAt = ts;
		}
		await this.refreshPendingOps();
		if (this.autoSyncEnabled) {
			await this.syncNow();
		}
	}

	async refreshPendingOps(): Promise<void> {
		try {
			this.pendingOps = await commands.countPendingSyncOps();
		} catch (err) {
			console.warn('Error al consultar operaciones pendientes de sincronización:', err);
		}
	}

	notifyLocalMutation() {
		void this.refreshPendingOps();
		if (!this.autoSyncEnabled) return;
		if (this.isSyncing) {
			this.pendingResync = true;
			return;
		}
		if (this.debounceTimer) clearTimeout(this.debounceTimer);
		this.debounceTimer = setTimeout(() => {
			this.debounceTimer = null;
			void this.syncNow();
		}, this.provider === 'google_drive' ? 1200 : 5000);
	}

	async configureLocalFolder(folderPath: string, passphrase: string): Promise<boolean> {
		const trimmed = folderPath.trim();
		if (!trimmed) {
			this.lastError = 'Selecciona o escribe una ruta de carpeta válida.';
			return false;
		}
		this.provider = 'local_folder';
		this.folderPath = trimmed;
		this.passphrase = passphrase;
		this.enabled = true;
		this.lastError = null;
		this.persistConfig();
		return this.syncNow();
	}

	async testWebDav(baseUrl: string, username: string, password: string): Promise<void> {
		await testWebDavConnection({
			baseUrl: baseUrl.trim(),
			username: username.trim(),
			password
		});
	}

	async configureWebDav(
		baseUrl: string,
		username: string,
		password: string,
		passphrase: string
	): Promise<boolean> {
		const trimmedUrl = baseUrl.trim();
		if (!trimmedUrl) {
			this.lastError = 'Ingresa una URL de WebDAV válida.';
			return false;
		}
		this.provider = 'webdav';
		this.webdavUrl = trimmedUrl;
		this.webdavUsername = username.trim();
		this.webdavPassword = password;
		this.passphrase = passphrase;
		this.enabled = true;
		this.lastError = null;
		this.persistConfig();
		return this.syncNow();
	}

	async signInAndSync(): Promise<boolean> {
		await this.connectGoogleDrive(
			this.gdriveClientId,
			this.gdriveClientSecret,
			this.provider === 'google_drive' ? this.passphrase : '',
			true
		);
		return this.profile !== null && this.isGoogleConnected;
	}

	async connectGoogleDrive(
		clientId: string,
		clientSecret: string,
		passphrase: string,
		fromSignIn = false
	): Promise<boolean> {
		if (this.signingIn || this.isSyncing) return false;
		const attempt = ++this.attempt;
		if (fromSignIn) this.signingIn = true;
		this.accountError = null;
		this.isSyncing = true;
		this.lastError = null;
		try {
			const tokens = await authorizeGoogleDrive(clientId, clientSecret);
			if (fromSignIn && attempt !== this.attempt) {
				this.isSyncing = false;
				return false;
			}
			if (this.profile && this.profile.sub !== tokens.profile.sub) {
				throw new Error('Choose the same Google account you used to sign in.');
			}
			if (this.driveOwner && this.driveOwner !== tokens.profile.sub) {
				throw new Error('This planner is linked to a different Google Drive. Reconnect the original account.');
			}
			this.profile = tokens.profile;
			this.driveOwner = tokens.profile.sub;
			this.provider = 'google_drive';
			this.gdriveClientId = tokens.clientId;
			this.gdriveClientSecret = tokens.clientSecret;
			this.gdriveAccessToken = tokens.accessToken;
			this.gdriveRefreshToken = tokens.refreshToken;
			this.gdriveExpiresAt = tokens.expiresAt;
			this.passphrase = passphrase;
			this.enabled = true;
			this.setGoogleAutoSync(false);
			this.signingIn = false;
			this.isSyncing = false;
			return true;
		} catch (err) {
			if (!fromSignIn || attempt === this.attempt) {
				this.lastError = err instanceof Error ? err.message : String(err);
				if (fromSignIn) this.accountError = 'googleLoginFailed';
			}
			this.signingIn = false;
			this.isSyncing = false;
			return false;
		}
	}

	async configureGoogleDrivePassphrase(passphrase: string): Promise<boolean> {
		if (!this.isGoogleConnected) return false;
		this.provider = 'google_drive';
		this.passphrase = passphrase;
		this.enabled = true;
		this.lastError = null;
		this.setGoogleAutoSync(false);
		return true;
	}

	disableSync() {
		this.enabled = false;
		this.lastError = null;
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = null;
		}
		this.persistConfig();
	}

	backupAt = $state<number | null>(null);

	private driveRevision: string | null = null;

	async pollDrive() {
		if (!this.autoSyncEnabled || this.provider !== 'google_drive' || this.debounceTimer) return;
		await this.syncNow('both', true);
	}

	async syncNow(direction: SyncDirection | 'recover' = 'both', polling = false): Promise<boolean> {
		if (!this.enabled || this.isSyncing) return false;
		if (direction === 'recover' || direction === 'restore') {
			if (this.provider !== 'google_drive') return false;
		}
		if (this.provider === 'google_drive' && direction !== 'both') this.setGoogleAutoSync(false);
		const adapter = this.createAdapter();
		if (!adapter) return false;

		this.isSyncing = true;
		this.syncProgress = { phase: 'starting' };
		this.lastError = null;
		try {
			let revision: string | null = null;
			if (polling && adapter instanceof GoogleDriveSyncAdapter) {
				revision = await adapter.revision();
				if (!this.autoSyncEnabled) return false;
				if (revision === this.driveRevision && !this.pendingOps) return true;
			}
			this.driveRevision = null;
			if (direction === 'recover') {
				this.lastSyncedAt = await recoverPlanner(commands);
				this.backupAt = Number(await commands.getMeta('planner_backup_at'));
				await this.refreshPendingOps();
				await this.onRemoteApplied?.();
				return true;
			}
			const res = await runSyncCycle(adapter, {
				direction,
				passphrase: this.passphrase.trim() || null,
				onProgress: (progress) => {
					this.syncProgress = progress;
				}
			});
			this.lastSyncedAt = res.syncedAt;
			if (direction === 'restore') this.backupAt = Number(await commands.getMeta('planner_backup_at'));
			await this.refreshPendingOps();
			if ((res.pulledOps > 0 || res.appliedSnapshot) && this.onRemoteApplied) {
				this.syncProgress = { phase: 'refreshing_ui' };
				await this.onRemoteApplied();
			}
			this.driveRevision = revision;
			return true;
		} catch (err) {
			this.lastError = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			this.isSyncing = false;
			this.syncProgress = null;
			if (this.pendingResync && this.autoSyncEnabled) {
				this.pendingResync = false;
				this.notifyLocalMutation();
			}
		}
	}
}

export const syncStore = new SyncStore();
