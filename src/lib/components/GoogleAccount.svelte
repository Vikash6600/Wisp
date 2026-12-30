<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { isTauriRuntime } from '$lib/db';
	import { isMobileTauriRuntime } from '$lib/domain/notifications';
	import { t } from '$lib/i18n';
	import { syncStore } from '$lib/stores/sync.svelte';
	import { uiStore } from '$lib/stores/ui.svelte';

	let { onContinue, onSync }: { onContinue?: () => void; onSync?: () => void } = $props();
	const desktop = isTauriRuntime() && !isMobileTauriRuntime();
	const configured = $derived(desktop && Boolean(syncStore.gdriveClientId.trim()));

	async function login() {
		if (await syncStore.signInAndSync()) {
			if (onContinue) onContinue();
			else if (onSync) onSync();
			else uiStore.setSettingsSection('sync');
		}
	}
</script>

<div
	class="space-y-3 rounded-2xl border bg-card/90 p-5 text-card-foreground shadow-sm backdrop-blur-xl"
>
	{#if onContinue}
		<img src="/wisp/icon.svg" class="size-12 rounded-xl" alt="" />
		<h2 id="onboarding-title" class="text-2xl font-semibold tracking-tight">Wisp</h2>
	{:else if !onSync}
		<h3 class="text-sm font-semibold">{t('accountTitle')}</h3>
	{/if}
	{#if syncStore.profile || syncStore.isGoogleConnected}
		<p class="break-all text-sm font-medium">
			{syncStore.profile?.email ?? t('syncGoogleConnected')}
		</p>
		<p class="text-xs leading-relaxed text-muted-foreground">{t('googleLogoutHint')}</p>
		<div class="flex flex-wrap gap-2">
			<Button
				type="button"
				size="sm"
				onclick={() => (onSync ? onSync() : uiStore.setSettingsSection('sync'))}
			>
				{t('sectionSync')}
			</Button>
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={syncStore.isSyncing}
				onclick={() => syncStore.signOut()}
			>
				{t('googleLogout')}
			</Button>
		</div>
	{:else}
		<p class="text-sm leading-relaxed text-muted-foreground">{t('googleSyncHint')}</p>
		{#if syncStore.signingIn}
			<p role="status" class="text-sm">{t('googleWaiting')}</p>
			<Button type="button" variant="outline" onclick={() => syncStore.cancelSignIn()}>
				{t('cancel')}
			</Button>
		{:else}
			<Button
				type="button"
				class="w-full rounded-xl"
				disabled={!configured || syncStore.isSyncing}
				onclick={login}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true" class="size-5 rounded-full bg-white p-0.5">
					<path
						fill="#4285f4"
						d="M22.6 12.2q0-1.1-.2-2.2H12v4.3h6a5.2 5.2 0 0 1-2.2 3.4v2.8h3.6q3.2-3 3.2-8.3"
					/>
					<path
						fill="#34a853"
						d="M12 23c3 0 5.5-1 7.4-2.5l-3.6-2.8a6.7 6.7 0 0 1-10-3.6H2.1V17A11 11 0 0 0 12 23"
					/>
					<path fill="#fbbc05" d="M5.8 14.1a6.8 6.8 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z" />
					<path
						fill="#ea4335"
						d="M12 5.4q2.6 0 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9A6.6 6.6 0 0 1 12 5.4"
					/>
				</svg>{t('googleLogin')}
			</Button>

			{#if !configured}
				<p class="text-xs text-muted-foreground">
					{desktop ? t('googleBuildMissing') : t('googleDesktopOnly')}
				</p>
			{/if}
		{/if}
		{#if syncStore.accountError}
			<p role="alert" class="text-xs text-destructive">{syncStore.lastError ?? t('googleLoginFailed')}</p>
		{/if}
		{#if onContinue}
			<Button
				type="button"
				variant="outline"
				class="w-full rounded-xl"
				onclick={() => {
					syncStore.cancelSignIn();
					onContinue?.();
				}}
			>
				{t('continueOffline')}
			</Button>
		{/if}
	{/if}
</div>
