<script lang="ts">
	import { isTauriRuntime } from '$lib/db';
	import { isMobileTauriRuntime } from '$lib/domain/notifications';
	import { pushBackLayer } from '$lib/domain/back-navigation';
	import { t } from '$lib/i18n';
	import { syncStore } from '$lib/stores/sync.svelte';
	import GoogleAccount from './GoogleAccount.svelte';
	import X from 'lucide-svelte/icons/x';

	let { workspace }: { workspace: () => void } = $props();
	type Panel = 'menu' | 'account' | 'sync';
	let panel = $state<Panel | null>(null);
	let surface = $state<HTMLElement>();
	let passphrase = $state('');
	const supported = isTauriRuntime() && !isMobileTauriRuntime();
	const connected = $derived(syncStore.provider === 'google_drive' && syncStore.isGoogleConnected);
	const active = $derived(connected && syncStore.enabled);
	const title = $derived(panel === 'account' ? t('accountTitle') : panel === 'sync' ? 'Google Drive sync' : 'Wisp');

	export function open(next: Panel = 'menu') {
		if (next === 'sync') passphrase = syncStore.provider === 'google_drive' ? syncStore.passphrase : '';
		panel = next;
	}

	function close() {
		if (panel === 'account' && syncStore.signingIn) syncStore.cancelSignIn();
		passphrase = '';
		panel = null;
	}

	function enableDrive() {
		if (connected) return syncStore.configureGoogleDrivePassphrase(passphrase);
		return syncStore.connectGoogleDrive(syncStore.gdriveClientId, syncStore.gdriveClientSecret, passphrase);
	}

	$effect(() => {
		if (!panel) return;
		surface?.focus();
		return pushBackLayer('wisp-tools', close);
	});

	function keys(event: KeyboardEvent) {
		if (!panel || event.defaultPrevented || event.key !== 'Escape') return;
		event.preventDefault();
		close();
	}
</script>

<svelte:window onkeydown={keys} />
{#if panel}
	<div class="fixed inset-0 z-30 grid place-items-center bg-black/25 p-3 backdrop-blur-sm">
		<button class="absolute inset-0" aria-label={t('close')} onclick={close}></button>
		<div bind:this={surface} tabindex="-1" role="dialog" aria-modal="true" aria-label={title}
			class="wisp-tools relative flex max-h-[95dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border text-foreground outline-none">
			<header class="flex items-center justify-between gap-2 border-b p-4">
				<h2 class="text-lg font-semibold">{title}</h2>
				<button class="rounded-lg p-1.5 hover:bg-accent" aria-label={t('close')} onclick={close}>
					<X size={18} />
				</button>
			</header>
			<div class="space-y-3 overflow-auto p-4">
				{#if panel === 'account'}
					<GoogleAccount onSync={() => open('sync')} />
				{:else if panel === 'sync'}
					<p class="text-sm text-muted-foreground">{t('googleSyncHint')}</p>
					{#if active}
						<p class="text-sm">{t('syncLastSynced')}: {syncStore.lastSyncedAt ? new Date(syncStore.lastSyncedAt).toLocaleString() : t('syncNever')}</p>
					{/if}
					{#if syncStore.isSyncing}
						<p role="status" class="text-sm">{t('syncing')}</p>
					{/if}
					{#if syncStore.lastError}
						<p role="alert" class="text-sm text-destructive">{syncStore.lastError}</p>
					{/if}
					{#if !supported || !syncStore.gdriveClientId.trim()}
						<p class="text-sm text-muted-foreground">{supported ? t('googleBuildMissing') : t('googleDesktopOnly')}</p>
					{:else if active}
						<label class="flex items-start justify-between gap-3 rounded-xl border p-3">
							<span>
								<span class="block text-sm font-medium">Auto-sync</span>
								<span class="block text-xs text-muted-foreground">Sync saved changes automatically when online.</span>
							</span>
							<input type="checkbox" class="mt-1 size-4 accent-primary" checked={syncStore.googleAutoSync}
								onchange={(event) => syncStore.setGoogleAutoSync(event.currentTarget.checked)} />
						</label>
						<div class="flex flex-wrap gap-2">
							<button class="action" disabled={syncStore.isSyncing} onclick={() => void syncStore.syncNow()}>{t('syncNow')}</button>
							<button class="action" disabled={syncStore.isSyncing} onclick={() => syncStore.disableSync()}>{t('syncDisable')}</button>
						</div>
						<details class="rounded-xl border p-3">
							<summary class="cursor-pointer text-sm font-medium">Advanced sync</summary>
							<p class="my-2 text-xs text-muted-foreground">Choose one direction for this sync. Auto-sync uses both directions.</p>
							<div class="flex flex-wrap gap-2">
								<button class="action" disabled={syncStore.isSyncing} onclick={() => void syncStore.syncNow('upload')}>Upload changes</button>
								<button class="action" disabled={syncStore.isSyncing} onclick={() => void syncStore.syncNow('download')}>Download changes</button>
							</div>
						</details>
					{:else}
						<label class="block text-sm">
								{t('syncPassphraseLabel')}
								<input type="password" bind:value={passphrase} autocomplete="off"
									class="mt-1 w-full rounded-xl border bg-background px-3 py-2 outline-none focus:border-foreground/45" />
							</label>
						<button class="action" disabled={syncStore.isSyncing || syncStore.signingIn}
							onclick={() => void enableDrive()}>{connected ? t('syncEnable') : t('syncGoogleConnect')}</button>
					{/if}
				{:else}
					<button class="action w-full" onclick={() => open('sync')}>Google Drive sync</button>
					<button class="action w-full" onclick={() => { close(); workspace(); }}>Switch to Weekly Planner</button>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.action {
		border: 1px solid var(--border);
		border-radius: 12px;
		padding: .6rem .8rem;
		background: var(--muted);
		text-align: left;
		font-size: .875rem;
		cursor: pointer;
	}
	.action:hover:not(:disabled) { background: var(--accent); }
	.action:disabled { opacity: .55; cursor: default; }
</style>
