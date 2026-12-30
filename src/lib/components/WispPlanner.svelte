<script lang="ts">
	import { plannerStore as planner } from '$lib/stores/planner.svelte';
	import { uiStore as ui } from '$lib/stores/ui.svelte';
	import { snapshot, save, move, list, toggle } from '$lib/stores/planner/wisp';
	import { starterTags } from '$lib/domain/task-tags';
	import { WISP_THEME_KEY } from '$lib/domain/wisp-themes';
	import {
		handleOverlayWindowDrag,
		isCustomTitlebarDesktop,
		isMacDesktopPlatform
	} from '$lib/domain/window-drag';
	import WispTools from './WispTools.svelte';
	import { t } from '$lib/i18n';
	let tools: WispTools;
	import WindowControls from './navigation/WindowControls.svelte';

	let { workspace }: { workspace: () => void } = $props();
	let theme = $state(localStorage.getItem(WISP_THEME_KEY) ?? 'Aurora');
	let update = $state<(data: ReturnType<typeof snapshot>) => void>();
	const host = {
		save,
		move,
		list,
		toggle,
		tags: starterTags,
		tools: (panel: 'menu' | 'account' | 'sync') => tools.open(panel),
		t,
		workspace: () => workspace(),
		details: (id: string) => ui.openTaskDetail(id),
		dates: (start: string, end: string) => planner.getScheduledDatesInRange(start, end),
		navigate: (date: string) => planner.goToDate(date),
		theme: (name: string) => {
			localStorage.setItem(WISP_THEME_KEY, name);
			ui.setDarkMode(!['White', 'Ivory', 'Mist'].includes(name));
			window.dispatchEvent(new Event('wisp-theme'));
		}
	};
	// A keyboard event inside the planner document cannot bubble to the host dialog.
	$effect(() => {
		const open =
			ui.selectedTaskId ||
			ui.settingsOpen ||
			ui.searchOpen ||
			ui.aiOpen ||
			ui.printPreviewOpen ||
			ui.archiveOpen;
		if (open && document.activeElement instanceof HTMLIFrameElement) document.activeElement.blur();
	});
	function connect(frame: HTMLIFrameElement) {
		const view = frame.contentWindow as Window & {
			connectPlanner: (api: typeof host) => typeof update;
		};
		update = view.connectPlanner(host);
	}
	$effect(() => {
		if (update && planner.initialized) update(snapshot(theme));
	});
	$effect(() => {
		const apply = () => (theme = localStorage.getItem(WISP_THEME_KEY) ?? 'Aurora');
		window.addEventListener('wisp-theme', apply);
		return () => window.removeEventListener('wisp-theme', apply);
	});
</script>

{#if isCustomTitlebarDesktop() || isMacDesktopPlatform()}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="flex h-8 shrink-0 items-center justify-end px-1" onmousedown={handleOverlayWindowDrag}>
		<WindowControls />
	</div>
{/if}
<iframe
	title="Wisp planner"
	class="min-h-0 w-full flex-1 border-0"
	src="/wisp/index.html"
	onload={(e) => connect(e.currentTarget as HTMLIFrameElement)}
></iframe>

<WispTools bind:this={tools} {workspace} />
