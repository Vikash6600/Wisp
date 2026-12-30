<script lang="ts">
	import '../app.css';
	import WispBackdrop from '$lib/components/WispBackdrop.svelte';
	let { children } = $props();

	$effect(() => {
		if (import.meta.env.DEV) return;

		const handleContextMenu = (e: MouseEvent) => {
			const el = e.target instanceof Element ? e.target : null;
			if (el?.closest('input, textarea, [contenteditable="true"]')) {
				return;
			}
			e.preventDefault();
		};

		window.addEventListener('contextmenu', handleContextMenu);
		return () => window.removeEventListener('contextmenu', handleContextMenu);
	});
</script>

<WispBackdrop />
<div class="wisp-root min-h-dvh bg-background text-foreground flex flex-col">
	{@render children()}
</div>
