function showPane(sync) {
	looks.hidden = sync;
	syncPanel.hidden = !sync;
	lookBtn.setAttribute('aria-pressed', !sync);
	syncBtn.setAttribute('aria-pressed', sync);
	document.querySelector('.prefContent').scrollTop = 0;
	if (sync) {
		storageSummary.textContent = tasks.length + ' tasks · ' + names.length + ' lists';
	}
	if (themes.open) animate(sync ? syncPanel : looks);
}
function showSettings() {
	family(active >= solidStart);
	showPane(false);
	themes.showModal();
}

const cards = new Map();
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
	names = [],
	colors = [],
	tabs = [...document.querySelectorAll('nav button')],
	reduce = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 1,
	week = 0,
	drag;
let tasks = [];
let chosenTags = new Set(),
	draftTags = [],
	draftOptions = [];
function tagsOf(t) {
	return t.tags;
}
function knownTags() {
	return [...new Set([...names, ...api.tags, ...tasks.flatMap(tagsOf)])];
}
function tagColor(n) {
	let i = names.indexOf(n);
	if (i >= 0) return colors[i];
	const starter = api.tags.indexOf(n);
	if (starter >= 0) return ['#dabaff', '#9edaff', '#ffc596', '#94ebce'][starter];
	return Object.values(hues)[Array.from(n).reduce((a, c) => a + c.codePointAt(0), 0) % 8];
}
function matchesTags(t) {
	return !chosenTags.size || tagsOf(t).some((n) => chosenTags.has(n));
}
function chip(n, on, action, all = false) {
	let b = document.createElement('button');
	b.type = 'button';
	b.setAttribute('aria-pressed', on);
	b.className = 'tagChip';
	if (!all) {
		let dot = document.createElement('i');
		dot.style.background = tagColor(n);
		b.append(dot);
	}
	b.append(n);
	b.onclick = action;
	return b;
}
function clearTags() {
	chosenTags.clear();
	render();
}
function renderTags() {
	let options = knownTags();
	chosenTags = new Set([...chosenTags].filter((n) => options.includes(n)));
	tagFilters.replaceChildren(chip(textFor('All tasks'), !chosenTags.size, clearTags, true));
	for (let n of options)
		tagFilters.append(
			chip(n, chosenTags.has(n), () => {
				if (chosenTags.has(n)) chosenTags.delete(n);
				else chosenTags.add(n);
				let pos = tagFilters.scrollLeft;
				render();
				tagFilters.scrollLeft = pos;
				tagFilters.children[options.indexOf(n) + 1].focus({ preventScroll: true });
			})
		);
	noMatch.hidden =
		!chosenTags.size ||
		tasks.some((t) => here(t) && (mode === 1 || (mode === 2 ? t.d >= 7 : t.d < 7)));
}
function drawOptions() {
	tagOptions.replaceChildren();
	for (let n of draftOptions) {
		let b = chip(n, draftTags.includes(n), () => {
			if (draftTags.includes(n)) draftTags = draftTags.filter((v) => v !== n);
			else draftTags.push(n);
			b.setAttribute('aria-pressed', draftTags.includes(n));
		});
		tagOptions.append(b);
	}
}
startTag.onclick = () => {
	tagCreator.hidden = !tagCreator.hidden;
	if (!tagCreator.hidden) tagInput.focus();
	else tagInput.value = '';
};
function makeNewTag() {
	let n = tagInput.value.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ');
	if (!n) {
		tagInput.value = '';
		tagInput.focus();
		return;
	}
	n = draftOptions.find((v) => v.toLowerCase() === n.toLowerCase()) || n;
	if (!draftOptions.includes(n)) draftOptions.push(n);
	if (!draftTags.includes(n)) draftTags.push(n);
	tagInput.value = '';
	tagCreator.hidden = true;
	drawOptions();
	tagOptions.children[draftOptions.indexOf(n)].focus();
}
makeTag.onclick = makeNewTag;
tagInput.onkeydown = (e) => {
	if (e.key === 'Enter' && !e.isComposing) {
		e.preventDefault();
		makeNewTag();
	}
	if (e.key === 'Escape') {
		e.preventDefault();
		tagCreator.hidden = true;
		tagInput.value = '';
		startTag.focus();
	}
};
let visibleDays = [0, 1, 2, 3, 4, 5, 6];
function here(t) {
	return (t.d >= 7 || (t.week === week && visibleDays.includes(t.d))) && matchesTags(t);
}
function animate(el, x = 0) {
	if (!reduce.matches)
		el.animate(
			[
				{ opacity: 0, transform: 'translate(' + x + 'px,8px)' },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: 360, easing: 'cubic-bezier(.2,.8,.25,1)' }
		);
}
const widthKey = 'wisp.columnWidths',
	compactWeek = matchMedia('(max-width:800px)');
let widths = Array(7).fill(0);
try {
	let saved = JSON.parse(localStorage.getItem(widthKey));
	if (
		Array.isArray(saved) &&
		saved.length === 7 &&
		saved.every((w) => w === 0 || (Number.isFinite(w) && w >= 120 && w <= 600))
	)
		widths = saved;
} catch {}
function layoutWeek(save = false) {
	grid.style.setProperty(
		'--tracks',
		visibleDays
			.map((d) => widths[d])
			.map((w) => (w ? w + 'px' : 'minmax(' + (widths.some(Boolean) ? '140px' : '0px') + ',1fr)'))
			.join(' ')
	);
	if (save)
		try {
			localStorage.setItem(widthKey, JSON.stringify(widths));
		} catch {}
}
let automatic = false;
try {
	automatic = localStorage.getItem('wisp.autofit') === 'yes';
} catch {}
function setAuto(value) {
	automatic = value;
	grid.classList.toggle('autoFit', value);
	document.getElementById('autoFit')?.setAttribute('aria-pressed', String(value));
	try {
		localStorage.setItem('wisp.autofit', value ? 'yes' : 'no');
	} catch {}
}
function leaveAuto() {
	if (!automatic) return;
	visibleDays.forEach(
		(d, i) => (widths[d] = Math.max(120, Math.min(600, grid.children[i].offsetWidth)))
	);
	setAuto(false);
	layoutWeek(true);
}
function fitWeek() {
	setAuto(false);
	widths.fill(0);
	layoutWeek(true);
	grid.scrollLeft = 0;
}
function addHandle(col, d) {
	const handle = document.createElement('div');
	handle.className = 'resizeDay';
	handle.tabIndex = 0;
	handle.role = 'separator';
	handle.setAttribute('aria-orientation', 'vertical');
	handle.setAttribute('aria-label', 'Resize ' + days[d]);
	handle.title = 'Drag to resize ' + days[d] + ' · Double-click to reset';
	handle.setAttribute('aria-valuemin', '100');
	handle.setAttribute('aria-valuemax', '600');
	let start;
	function adjust(w) {
		leaveAuto();
		widths[d] = Math.round(Math.max(120, Math.min(600, w)));
		layoutWeek();
	}
	handle.onpointerdown = (e) => {
		if (e.button !== 0 || !e.isPrimary) return;
		closePeek();
		cancelOpen();
		handle.setPointerCapture(e.pointerId);
		start = {
			x: e.clientX,
			w: col.getBoundingClientRect().width,
			old: widths[d],
			scroll: grid.scrollLeft
		};
		document.body.classList.add('resizing');
	};
	handle.onpointermove = (e) => {
		if (start && handle.hasPointerCapture(e.pointerId))
			adjust(start.w + e.clientX - start.x + grid.scrollLeft - start.scroll);
	};
	function finish(cancel) {
		if (!start) return;
		if (cancel) widths[d] = start.old;
		start = null;
		document.body.classList.remove('resizing');
		layoutWeek(true);
	}
	handle.onpointerup = () => finish(false);
	handle.onpointercancel = () => finish(true);
	handle.onlostpointercapture = () => finish(false);
	handle.ondblclick = () => {
		leaveAuto();
		widths[d] = 0;
		layoutWeek(true);
	};
	handle.onkeydown = (e) => {
		if (e.key === 'Escape') {
			finish(true);
			return;
		}
		if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
		e.preventDefault();
		if (e.key === 'Home') {
			leaveAuto();
			widths[d] = 0;
		} else adjust(col.offsetWidth + (e.key === 'ArrowLeft' ? -20 : 20));
		layoutWeek(true);
	};
	col.append(handle);
}
const weekObserver = new ResizeObserver((entries) => {
	for (let { target } of entries) {
		let handle = target.querySelector('.resizeDay');
		if (handle) handle.setAttribute('aria-valuenow', target.offsetWidth);
	}
});
compactWeek.addEventListener('change', () =>
	requestAnimationFrame(() => {
		grid.scrollLeft = 0;
		reveal();
	})
);
function render() {
	cards.clear();
	if (!visibleDays.includes(selected)) selected = visibleDays[0];
	renderTags();
	weekObserver.disconnect();
	layoutWeek();
	tabs.forEach((t, i) => {
		t.classList.toggle('active', mode === i);
		t.onclick = () => {
			switchView(i);
		};
	});
	document.querySelector('nav b').style.transform = 'translateX(' + 100 * mode + '%)';
	grid.style.display = mode === 2 ? 'none' : 'grid';
	board.hidden = mode === 0;
	let fmt = (i) =>
		date(i).toLocaleDateString(document.documentElement.lang, { month: 'short', day: 'numeric' });
	const firstDay = visibleDays[0],
		lastDay = visibleDays.at(-1);
	let visible = tasks.filter((t) => here(t) && (mode === 2 ? t.d >= 7 : t.d < 7));
	bar.innerHTML =
		(mode === 2
			? ' <h1>Lists</h1>'
			: '<h1><button id=range aria-label="Choose date" data-action="calendar">' +
				fmt(firstDay) +
				(date(firstDay).getFullYear() === date(lastDay).getFullYear()
					? ''
					: ' <i>' + date(firstDay).getFullYear() + '</i>') +
				(firstDay === lastDay
					? ''
					: ' – ' +
						(date(firstDay).getMonth() === date(lastDay).getMonth()
							? date(lastDay).getDate()
							: fmt(lastDay))) +
				' <i>' +
				date(lastDay).getFullYear() +
				'</i><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button></h1><button aria-label="Previous week" data-action="previousWeek"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><button data-action="today">Today</button><button aria-label="Next week" data-action="nextWeek"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>') +
		'<small class=end>' +
		visible.filter((t) => t.done).length +
		' of ' +
		visible.length +
		' complete</small><progress max="' +
		(visible.length || 1) +
		'" value="' +
		visible.filter((t) => t.done).length +
		'"></progress>';
	if (mode !== 2) {
		let fit = document.createElement('button');
		fit.id = 'fitWeek';
		fit.title = 'Reset all column widths';
		fit.innerHTML =
			'<svg viewBox="0 0 24 24"><path d="M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3"/></svg> Fit week';
		fit.onclick = fitWeek;
		let auto = document.createElement('button');
		auto.id = 'autoFit';
		auto.title = 'Size each day to its tasks and keep details on one line';
		auto.innerHTML =
			'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 19h18M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4"/></svg> Auto-fit';
		auto.onclick = () => {
			if (automatic) return fitWeek();
			setAuto(true);
			grid.scrollLeft = 0;
		};
		bar.append(auto, fit);
		grid.classList.toggle('autoFit', automatic);
		auto.setAttribute('aria-pressed', String(automatic));
	}
	translateStatic(bar);
	if (document.documentElement.lang !== 'en')
		bar.querySelector('small').textContent =
			api.t('searchFilterCompleted') +
			' ' +
			visible.filter((t) => t.done).length +
			'/' +
			visible.length;
	grid.replaceChildren();
	lists.replaceChildren();
	[...days, ...names].forEach((label, d) => {
		if (d < 7 && !visibleDays.includes(d)) return;
		let col = document.createElement('div'),
			group = tasks.filter((t) => here(t) && t.d === d);
		col.className = d >= 7 ? 'list' : 'day' + (d === selected ? ' today' : '');
		col.innerHTML =
			'<h3>' +
			(d < 7
				? '<span>' + date(d).getDate() + '</span>'
				: '<i class=dot style="--c:' + colors[d - 7] + '"></i>') +
			safeLabel(label) +
			'<small class=end>' +
			group.filter((t) => t.done).length +
			'/' +
			group.length +
			'</small></h3>';
		if (d < 7) {
			let h = col.querySelector('h3'),
				b = document.createElement('button');
			b.append(h.firstChild, h.firstChild.nextSibling);
			b.onclick = () => add(d);
			b.title = 'Add task for ' + fmt(d);
			let dayName = document.createElement('strong');
			dayName.className = 'weekday';
			dayName.textContent = label.slice(0, 3);
			dayName.dataset.suffix = label.slice(3);
			b.lastChild.replaceWith(dayName);
			b.setAttribute('aria-label', 'Add task for ' + label + ' ' + fmt(d));
			h.prepend(b);
			addHandle(col, d);
			weekObserver.observe(col);
		}
		if (!group.length) col.querySelector('h3 small').hidden = true;
		col.ondragover = (e) => {
			e.preventDefault();
			col.classList.add('over');
		};
		col.ondragleave = (e) => {
			if (!col.contains(e.relatedTarget)) col.classList.remove('over');
		};
		col.ondrop = (e) => {
			e.preventDefault();
			if (!drag) return;
			let rect = document.querySelector('[data-moving]')?.getBoundingClientRect();
			let task = drag;
			drag = null;
			commit('Task moved', () => api.move(task.id, locationFor(d))).then((ok) => {
				if (!ok) return;
				let el = cards.get(task.id);
				if (el && rect && !reduce.matches) {
					let end = el.getBoundingClientRect();
					el.animate(
						[
							{
								transform:
									'translate(' + (rect.left - end.left) + 'px,' + (rect.top - end.top) + 'px)',
								opacity: 0.4
							},
							{ transform: 'none', opacity: 1 }
						],
						{ duration: 350, easing: 'ease-out' }
					);
				}
			});
		};
		group.forEach((t) => {
			let card = document.createElement('article');
			cards.set(t.id, card);
			card.draggable = false;
			card.ondragstart = () => {
				drag = t;
				card.dataset.moving = 1;
			};
			card.ondragend = () => {
				drag = null;
				delete card.dataset.moving;
			};
			card.className = t.done ? 'done' : '';
			const shownTags = tagsOf(t).filter((n) => d < 7 || n !== names[d - 7]);
			card.innerHTML =
				'<div class=row><button class=tick></button><b></b></div>' +
				(shownTags.length || (d < 7 && t.time)
					? '<footer>' +
						shownTags
							.map((n) => '<em style="--c:' + tagColor(n) + '">' + safeLabel(n) + '</em>')
							.join('') +
						(d < 7 && t.time ? '<time>' + t.time + '</time>' : '') +
						'</footer>'
					: '');
			card.querySelector('b').textContent = t.name;
			let btn = card.querySelector('button');
			btn.setAttribute('aria-label', t.name);
			btn.setAttribute('aria-pressed', !!t.done);
			btn.onclick = async () => {
				closePeek();
				const done = !t.done;
				const saved = await commit(done ? 'Task completed' : 'Task reopened', () => api.toggle(t.id, done));
				if (saved && done) celebrateCompletion();
			};
			enableDetails(card, t);
			col.append(card);
		});
		let plus = document.createElement('button');
		plus.className = 'add';
		plus.textContent = '＋  ' + textFor('Add task');
		plus.onclick = () => add(d);
		col.append(plus);
		(d < 7 ? grid : lists).append(col);
	});
}
let offset = 6,
	now = new Date(),
	todayIndex = (now.getDay() + offset) % 7;
let selected = todayIndex,
	month;
const date = (i) =>
	new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex + week * 7 + i, 12);
const key = (x) =>
	[
		x.getFullYear(),
		String(x.getMonth() + 1).padStart(2, '0'),
		String(x.getDate()).padStart(2, '0')
	].join('-');
function locate(x) {
	selected = (x.getDay() + offset) % 7;
	week = Math.round(
		(x - new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex + selected, 12)) /
			604800000
	);
}
function reveal() {
	if (mode === 2) return;
	let cell = grid.children[visibleDays.indexOf(selected)];
	if (!cell) return;
	let offset = cell.offsetLeft - grid.children[0].offsetLeft;
	if (
		compactWeek.matches ||
		offset < grid.scrollLeft ||
		offset + cell.offsetWidth > grid.scrollLeft + grid.clientWidth + 1
	)
		grid.scrollLeft = offset;
}
function move(n) {
	let old = week;
	if (n === null) {
		week = 0;
		selected = todayIndex;
	} else week += n;
	navigate(old);
}
function openCalendar() {
	month = new Date(date(selected).getFullYear(), date(selected).getMonth(), 1);
	draw();
	calendar.showModal();
}
function shiftMonth(n) {
	month.setMonth(month.getMonth() + n);
	draw();
	animate(dates, n * 14);
}
function draw() {
	monthTitle.textContent = month.toLocaleDateString(document.documentElement.lang, {
		month: 'long',
		year: 'numeric'
	});
	dates.replaceChildren();
	let current = month.getTime();
	api
		.dates(
			key(new Date(month.getFullYear(), month.getMonth(), -6)),
			key(new Date(month.getFullYear(), month.getMonth(), 43))
		)
		.then((busyDates) => {
			if (month.getTime() === current)
				for (let b of dates.querySelectorAll('button'))
					b.classList.toggle('busy', busyDates.has(b.getAttribute('aria-label')));
		});
	for (let day of days.map((d) => d.slice(0, 2))) {
		let l = document.createElement('small');
		l.textContent = day;
		dates.append(l);
	}
	let start = 1 - ((month.getDay() + offset) % 7);
	for (let i = 0; i < 42; i++) {
		let x = new Date(month.getFullYear(), month.getMonth(), start + i, 12),
			b = document.createElement('button');
		b.textContent = x.getDate();
		b.setAttribute('aria-label', key(x));
		b.classList.toggle('other', x.getMonth() !== month.getMonth());
		b.classList.toggle('chosen', key(x) === key(date(selected)));
		b.classList.toggle('now', key(x) === key(now));
		b.classList.toggle(
			'busy',
			tasks.some((t) => t.d < 7 && key(date(t.d + (t.week - week) * 7)) === key(x))
		);
		b.onclick = () => {
			let old = week;
			locate(x);
			calendar.close();
			navigate(old);
		};
		dates.append(b);
	}
}
for (const dialog of [modal, calendar, themes, listModal]) {
	let down = false;
	function outside(e) {
		const r = dialog.getBoundingClientRect();
		return (
			e.target === dialog &&
			(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
		);
	}
	dialog.addEventListener('pointerdown', (e) => {
		down = e.button === 0 && e.isPrimary && outside(e);
	});
	dialog.addEventListener('pointercancel', () => {
		down = false;
	});
	dialog.addEventListener('close', () => {
		down = false;
	});
	dialog.addEventListener('click', (e) => {
		const dismiss = down && outside(e);
		down = false;
		if (dismiss) {
			e.stopPropagation();
			dialog.close();
		}
	});
}
let rail = document.querySelector('nav');
rail.onpointermove = (e) =>
	rail.style.setProperty('--x', e.clientX - rail.getBoundingClientRect().left + 'px');
rail.onpointerleave = () => rail.style.removeProperty('--x');
tabs.forEach((tab, i) =>
	tab.insertAdjacentHTML(
		'afterbegin',
		'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="' +
			['M3 9h18M8 2v4M16 2v4', 'M3 12h18', 'M9 4v16M15 4v16'][i] +
			'"/></svg>'
	)
);
function switchView(i) {
	if (mode === i) return;
	let before = board.getBoundingClientRect(),
		old = mode;
	mode = i;
	render();
	reveal();
	if (reduce.matches) return;
	if (i !== 0 && old !== 0)
		board.animate(
			[
				{ transform: 'translateY(' + (before.top - board.getBoundingClientRect().top) + 'px)' },
				{ transform: 'none' }
			],
			{ duration: 390, easing: 'cubic-bezier(.2,.8,.25,1)' }
		);
	else if (i !== 0) animate(board);
	if (old === 2 && i !== 2)
		Array.from(grid.children).forEach((el, j) =>
			el.animate(
				[
					{ opacity: 0, transform: 'translateY(-14px)' },
					{ opacity: 1, transform: 'none' }
				],
				{ duration: 310, delay: j * 32, fill: 'backwards' }
			)
		);
}
