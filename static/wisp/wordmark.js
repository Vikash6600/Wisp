const celebrateCompletion = (() => {
	const logo = document.getElementById('tools');
	const eyes = logo.querySelector('.eyelids');
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	let reset;

	logo.addEventListener('pointermove', (event) => {
		if (reduced.matches) return;
		const rect = logo.getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width - 0.21) * 6;
		logo.style.setProperty('--eye-x', Math.max(-1.6, Math.min(1.6, x)) + 'px');
		logo.style.setProperty('--eye-y', ((event.clientY - rect.top) / rect.height * 2 - 1) + 'px');
	});
	logo.addEventListener('pointerleave', () => {
		logo.style.removeProperty('--eye-x');
		logo.style.removeProperty('--eye-y');
	});
	logo.addEventListener('click', () => {
		if (!reduced.matches && !logo.classList.contains('success')) {
			eyes.animate({ transform: ['scaleY(1)', 'scaleY(.06)', 'scaleY(1)'] }, 230);
		}
	});

	return () => {
		clearTimeout(reset);
		if (logo.classList.contains('success')) {
			logo.classList.remove('success');
			// Restart the dot bounce for consecutive completions.
			void logo.offsetWidth;
		}
		logo.classList.add('success');
		reset = setTimeout(() => logo.classList.remove('success'), 1040);
	};
})();
