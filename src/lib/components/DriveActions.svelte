<script lang="ts">
	import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
	import { syncStore as sync } from '$lib/stores/sync.svelte';
	import type { SyncDirection } from '$lib/sync/engine';
	import { t } from '$lib/i18n';

	let confirmation = $state<'restore' | 'recover' | null>(null);
	let status = $state('');
	const results = {
		both: 'Two-way sync complete.',
		upload: 'Upload complete.',
		download: 'Download complete. Local changes were not uploaded.',
		restore: 'Planner restored from Drive. Your previous planner is backed up locally.',
		recover: 'Local backup restored. Your previous planner is now the backup.'
	};

	async function run(direction: SyncDirection | 'recover') {
		confirmation = null;
		status = '';
		if (await sync.syncNow(direction)) status = results[direction];
	}
</script>

<fieldset disabled={sync.isSyncing} class="min-w-0 space-y-3 text-sm">
	<legend class="font-medium">Choose how to sync</legend>
	<button type="button" class="w-full bg-primary text-primary-foreground" onclick={() => run('both')}>Sync both ways</button>
	<div class="grid grid-cols-2 gap-2">
		<button type="button" onclick={() => run('upload')}>Upload only</button>
		<button type="button" onclick={() => run('download')}>Download only</button>
	</div>
	<p class="text-xs text-muted-foreground">Upload sends pending edits. Download merges incoming changes. The newest edit wins for each item.</p>
	<label class="flex items-center gap-2">
		<input type="checkbox" checked={sync.googleAutoSync}
			onchange={(event) => sync.setGoogleAutoSync(event.currentTarget.checked)} />
		Auto-sync both ways
	</label>
	<p class="text-xs text-muted-foreground">Turning this on starts two-way sync. One-way sync and restore turn it off.</p>
	<details class="rounded-xl border p-3">
		<summary class="cursor-pointer font-medium">Advanced sync</summary>
		<div class="mt-3 grid gap-2">
			<button type="button" class="text-destructive" onclick={() => confirmation = 'restore'}>Restore from cloud</button>
			{#if sync.backupAt}
				<button type="button" onclick={() => confirmation = 'recover'}>Restore local backup</button>
				<p class="text-xs text-muted-foreground">Local backup saved {new Date(sync.backupAt).toLocaleString()}</p>
			{/if}
		</div>
	</details>
	{#if status && !sync.lastError}<p role="status">{status}</p>{/if}
	<button type="button" onclick={() => sync.disableSync()}>{t('syncDisable')}</button>
</fieldset>

<ConfirmDialog
	open={confirmation !== null}
	title={confirmation === 'restore' ? 'Replace this planner with Drive data?' : 'Restore the local backup?'}
	description={confirmation === 'restore'
		? 'This replaces all local tasks, lists, boards and recurring tasks, including unsent edits. Your current planner will become the only local restore backup. Nothing will be uploaded.'
		: 'This replaces this planner with the saved copy and its pending edits. The current planner will become the new local backup. Nothing will be uploaded.'}
	confirmLabel={confirmation === 'restore' ? 'Replace from Drive' : 'Restore backup'}
	confirmVariant="destructive"
	onCancel={() => confirmation = null}
	onConfirm={() => confirmation && void run(confirmation)}
/>

<style>
	button {
		border: 1px solid var(--border);
		border-radius: 0.7rem;
		padding: 0.55rem 0.75rem;
		font-weight: 500;
		cursor: pointer;
	}
	button:disabled { opacity: 0.55; cursor: wait; }
	button:hover:enabled { border-color: currentColor; }
</style>
