let editing = null,
	waitPeek;
function closePeek() {
	clearTimeout(waitPeek);
	peek.hidden = true;
}
window.addEventListener('scroll', closePeek, true);
window.addEventListener('resize', closePeek);
document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') closePeek();
});
function progressText(items) {
	return items.filter((i) => i.done).length + '/' + items.length;
}
let toastTimer;
function notify(msg, undo = true) {
	clearTimeout(toastTimer);
	toast.hidden = false;
	toastText.textContent = textFor(msg);
	reverse.hidden = !undo;
	animate(toast);
	toastTimer = setTimeout(() => (toast.hidden = true), 6500);
}
function safeLabel(value) {
	let span = document.createElement('span');
	span.textContent = value;
	return span.innerHTML;
}
const hues = {
	Mint: '#94ebce',
	Sky: '#9edaff',
	Lilac: '#dabaff',
	Peach: '#ffc596',
	Rose: '#ff95ad',
	Honey: '#ffdc72',
	Teal: '#50cecb',
	Blue: '#839fff'
};
Object.entries(hues).forEach(([label, c], i) => {
	let wrap = document.createElement('label'),
		radio = document.createElement('input');
	radio.type = 'radio';
	radio.name = 'hue';
	radio.value = c;
	radio.checked = i === 0;
	radio.setAttribute('aria-label', label);
	wrap.title = label;
	wrap.style.setProperty('--hue', c);
	wrap.append(radio);
	swatches.append(wrap);
});
newList.onclick = () => {
	closePeek();
	listName.value = '';
	listError.hidden = true;
	listName.removeAttribute('aria-invalid');
	listForm.elements.hue.value = Object.values(hues)[names.length % 8];
	listModal.showModal();
	listName.focus();
};
listName.oninput = () => {
	listError.hidden = true;
	listName.removeAttribute('aria-invalid');
};
listForm.onsubmit = async (e) => {
	e.preventDefault();
	let name = listName.value.trim().replace(/\s+/g, ' ');
	if (!name || names.some((n) => n.toLowerCase() === name.toLowerCase())) {
		listError.textContent = name
			? 'That list already exists. Choose a different name.'
			: 'Enter a list name.';
		listName.setAttribute('aria-invalid', 'true');
		listError.hidden = false;
		listName.focus();
		return;
	}
	if (!(await commit('List created', () => api.list(name, listForm.elements.hue.value)))) return;
	listModal.close();
	let col = lists.lastElementChild;
	if (!col) return;
	col.querySelector('.add').focus({ preventScroll: true });
	col.scrollIntoView({
		behavior: reduce.matches ? 'instant' : 'smooth',
		block: 'center',
		inline: 'nearest'
	});
	if (!reduce.matches)
		col.animate(
			[
				{ opacity: 0.3, transform: 'translateY(9px)', background: 'var(--soft)' },
				{ opacity: 1, transform: 'none', background: 'transparent' }
			],
			{ duration: 440, easing: 'cubic-bezier(.2,.8,.2,1)' }
		);
};
function syncDay() {
	if (
		!compactWeek.matches ||
		mode === 2 ||
		!grid.clientWidth ||
		grid.clientWidth > grid.children[0].offsetWidth * 1.2
	)
		return;
	selected =
		visibleDays[
			Math.max(
				0,
				Math.min(visibleDays.length - 1, Math.round(grid.scrollLeft / grid.children[0].offsetWidth))
			)
		];
	Array.from(grid.children).forEach((c, i) =>
		c.classList.toggle('today', visibleDays[i] === selected)
	);
}
grid.addEventListener('scroll', syncDay);
function validateTitle() {
	let bad = !titleField.value.trim();
	titleField.setAttribute('aria-invalid', String(bad));
	titleError.hidden = !bad;
	if (bad) titleField.focus();
	return !bad;
}
titleField.oninput = () => {
	if (!titleError.hidden) validateTitle();
};
titleField.oninvalid = validateTitle;
let activeMenu;
function closeMenu() {
	if (activeMenu) {
		activeMenu.hidden = true;
		activeMenu.previousElementSibling.setAttribute('aria-expanded', 'false');
		activeMenu = null;
	}
}
function dropdown(select, label) {
	let wrap = document.createElement('div'),
		button = document.createElement('button'),
		menu = document.createElement('div');
	wrap.className = 'selectWrap';
	select.before(wrap);
	wrap.append(button, menu);
	select.hidden = true;
	button.type = 'button';
	button.id = select.id + 'Button';
	button.className = 'choice';
	menu.id = select.id + 'Menu';
	menu.setAttribute('role', 'listbox');
	menu.setAttribute('aria-label', label);
	menu.hidden = true;
	menu.className = 'choices';
	button.setAttribute('aria-controls', menu.id);
	button.setAttribute('aria-haspopup', 'listbox');
	button.setAttribute('aria-expanded', 'false');
	function sync() {
		button.innerHTML =
			'<span></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
		button.firstChild.textContent = select.selectedOptions[0].textContent;
		button.title = button.textContent;
		button.setAttribute('aria-label', label + ' · ' + button.textContent);
		wrap.hidden = false;
	}
	function choose(i) {
		select.selectedIndex = i;
		select.dispatchEvent(new Event('change'));
		sync();
		closeMenu();
		button.focus();
	}
	button.onclick = () => {
		if (!menu.hidden) return closeMenu();
		closeMenu();
		activeMenu = menu;
		menu.replaceChildren();
		Array.from(select.options).forEach((o, i) => {
			let b = document.createElement('button');
			b.type = 'button';
			b.innerHTML =
				'<span></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>';
			b.firstChild.textContent = o.textContent;
			b.setAttribute('role', 'option');
			b.setAttribute('aria-selected', String(o.selected));
			b.onclick = () => choose(i);
			menu.append(b);
		});
		menu.hidden = false;
		button.setAttribute('aria-expanded', 'true');
		menu.children[select.selectedIndex].focus();
		menu.scrollIntoView({ block: 'nearest' });
	};
	wrap.onkeydown = (e) => {
		if (e.key === 'Tab') {
			closeMenu();
			return;
		}
		if (e.key === 'Escape' && !menu.hidden) {
			e.preventDefault();
			e.stopPropagation();
			closeMenu();
			button.focus();
			return;
		}
		if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
		e.preventDefault();
		let index = menu.hidden
			? select.selectedIndex
			: Array.from(menu.children).indexOf(document.activeElement);
		let i =
			e.key === 'Home'
				? 0
				: e.key === 'End'
					? select.length - 1
					: Math.max(0, Math.min(select.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)));
		if (menu.hidden) choose(i);
		else menu.children[i].focus();
	};
	return sync;
}
const syncDest = dropdown(dest, 'Destination');
modal.addEventListener('pointerdown', (e) => {
	if (!e.target.closest('.selectWrap')) closeMenu();
});
modal.addEventListener('close', closeMenu);

let pendingOpen, carry;
const expanded = new Set();
function cancelOpen() {
	clearTimeout(pendingOpen);
}
function stopCarry(e) {
	if (!carry) return;
	let { ghost, col, card } = carry;
	cancelAnimationFrame(carry.frame);
	carry = null;
	ghost.remove();
	card.classList.remove('moving');
	document.body.classList.remove('carry');
	col?.classList.remove('over');
	if (e && col && !col.contains(card)) col.ondrop(e);
	delete card.dataset.moving;
	drag = null;
}
let touchTimer,
	origin,
	blockTap = 0;
function track(x, y) {
	if (!carry) return;
	carry.x = x;
	carry.y = y;
	let hit = document.elementFromPoint(x, y)?.closest('.day,.list');
	if (hit !== carry.col) {
		carry.col?.classList.remove('over');
		carry.col = hit;
		hit?.classList.add('over');
	}
	carry.ghost.style.transform =
		'translate(' +
		Math.min(x + 10, innerWidth - carry.ghost.offsetWidth - 4) +
		'px,' +
		(y + 8) +
		'px)';
}
const plannerViewport = document.querySelector('main');
function scrollEdges() {
	if (!carry) return;
	let { x, y } = carry,
		r = grid.getBoundingClientRect();
	if (y > r.top && y < r.bottom)
		grid.scrollLeft += x < r.left + 32 ? -10 : x > r.right - 32 ? 10 : 0;
	const viewport = plannerViewport.getBoundingClientRect();
	if (y < viewport.top + 50 || y > viewport.bottom - 50)
		plannerViewport.scrollBy(0, y < viewport.top + 50 ? -9 : 9);
	track(x, y);
	carry.frame = requestAnimationFrame(scrollEdges);
}
document.addEventListener(
	'touchmove',
	(e) => {
		let pt = e.touches[0];
		if (!pt) return;
		if (carry) {
			e.preventDefault();
			track(pt.clientX, pt.clientY);
		} else if (origin && Math.hypot(pt.clientX - origin.x, pt.clientY - origin.y) > 9)
			clearTimeout(touchTimer);
	},
	{ passive: false }
);
for (let kind of ['touchend', 'touchcancel'])
	document.addEventListener(
		kind,
		(e) => {
			clearTimeout(touchTimer);
			origin = null;
			if (!carry) return;
			blockTap = Date.now() + 550;
			if (e.cancelable) e.preventDefault();
			stopCarry(kind === 'touchend' ? e : null);
		},
		{ passive: false }
	);
document.addEventListener('mousemove', (e) => {
	if (!carry) return;
	if (!(e.buttons & 1)) return stopCarry();
	track(e.clientX, e.clientY);
});
document.addEventListener('mouseup', (e) => stopCarry(e));
document.addEventListener('mousedown', cancelOpen, true);
window.addEventListener('blur', () => {
	cancelOpen();
	stopCarry();
});
document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') {
		stopCarry();
		cancelOpen();
	}
});
function linkTask(card, t, row, items) {
	let toggle = document.createElement('button'),
		panel = document.createElement('div');
	panel.className = 'mini';
	toggle.className = 'subToggle' + (items.length ? '' : ' empty');
	row.append(toggle);
	card.append(panel);
	function refresh() {
		let show = expanded.has(t.id) && items.length > 0;
		panel.hidden = !show;
		toggle.setAttribute('aria-expanded', show);
		toggle.title = items.length ? 'Subtasks ' + progressText(items) : 'Add subtask';
		toggle.setAttribute('aria-label', toggle.title);
		toggle.innerHTML =
			'<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>' +
			(items.length ? progressText(items) : '');
		if (!items.length)
			toggle.innerHTML =
				'<svg viewBox="0 0 24 24"><path d="M4 5v9q0 2 2 2h5M17 11v10m-5-5h10"/></svg>';
	}
	function create() {
		add(t.d, t);
		subName.focus();
	}
	toggle.onclick = () => {
		closePeek();
		if (!items.length) return create();
		if (expanded.has(t.id)) expanded.delete(t.id);
		else expanded.add(t.id);
		refresh();
		if (!panel.hidden) animate(panel);
	};
	for (let item of items) {
		let label = document.createElement('label'),
			box = document.createElement('input'),
			text = document.createElement('span');
		box.type = 'checkbox';
		box.checked = item.done;
		text.textContent = item.name;
		box.onchange = () => {
			commit('Subtask updated', () => api.toggle(item.id, box.checked));
		};
		label.append(box, text);
		panel.append(label);
	}
	let plus = document.createElement('button');
	plus.className = 'subAdd';
	plus.textContent = '＋ Add subtask';
	plus.onclick = create;
	panel.append(plus);
	refresh();
	const control = (e) => e.target.closest('.tick,.mini,.status');
	card.onmousedown = (e) => {
		if (e.button !== 0 || control(e) || e.detail !== 2) return;
		e.preventDefault();
		cancelOpen();
		closePeek();
		let ghost = document.createElement('div');
		ghost.id = 'ghost';
		ghost.textContent = t.name;
		ghost.style.cssText =
			'left:0;top:0;transform:translate(' + (e.clientX + 10) + 'px,' + (e.clientY + 8) + 'px)';
		document.body.append(ghost);
		document.body.classList.add('carry');
		card.classList.add('moving');
		card.dataset.moving = 1;
		drag = t;
		carry = { ghost, card };
		track(e.clientX, e.clientY);
		scrollEdges();
	};
	card.addEventListener(
		'touchstart',
		(e) => {
			clearTimeout(touchTimer);
			if (control(e) || e.touches.length !== 1) return;
			let pt = e.touches[0];
			origin = { x: pt.clientX, y: pt.clientY };
			touchTimer = setTimeout(() => {
				if (origin && card.isConnected && !carry)
					card.onmousedown({
						target: card,
						button: 0,
						detail: 2,
						preventDefault() {},
						clientX: origin.x,
						clientY: origin.y
					});
			}, 460);
		},
		{ passive: true }
	);
	card.oncontextmenu = (e) => {
		if (origin || carry) e.preventDefault();
	};
	card.onclick = (e) => {
		if (Date.now() < blockTap) return;
		if (control(e) || e.detail > 1 || carry) return;
		cancelOpen();
		closePeek();
		if (!e.detail || e.pointerType === 'touch') return add(t.d, t);
		pendingOpen = setTimeout(() => {
			if (card.isConnected && !document.querySelector('dialog[open]')) add(t.d, t);
		}, 260);
	};
	card.onpointerover = (e) => {
		if (control(e)) closePeek();
		else if (e.relatedTarget?.closest?.('.tick,.mini,.status')) card.onpointerenter(e);
	};
}
function enableDetails(card, t) {
	const items = t.subs || [],
		title = card.querySelector('b'),
		open = document.createElement('button');
	open.className = 'taskTitle';
	open.setAttribute('aria-label', 'Edit ' + t.name);
	title.replaceWith(open);
	open.append(title);
	{
		let row = document.createElement('div');
		row.className = 'status';
		row.innerHTML = t.notes
			? '<svg viewBox="0 0 24 24" aria-label="Notes"><path d="M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4"/></svg>'
			: '';
		linkTask(card, t, row, items);
		let meta = card.querySelector('footer');
		if (!meta) card.querySelector('.row').append(row);
		else meta.append(row);
	}

	card.addEventListener('dragstart', closePeek);
	card.onpointerleave = closePeek;
	card.onpointerenter = (e) => {
		if (e.pointerType !== 'mouse' || drag || modal.open) return;
		closePeek();
		waitPeek = setTimeout(() => {
			if (
				card.querySelector('.mini:hover,.status:hover,.tick:hover') ||
				!card.isConnected ||
				!card.matches(':hover') ||
				drag ||
				document.querySelector('dialog[open]')
			)
				return;
			peek.replaceChildren();
			function line(tag, value, cls = '') {
				let node = document.createElement(tag);
				node.textContent = value;
				node.className = cls;
				peek.append(node);
			}
			line('h3', t.name);
			line(
				'p',
				t.notes ? t.notes.slice(0, 165) + (t.notes.length > 165 ? '…' : '') : 'No notes yet'
			);
			line('b', items.length ? 'Subtasks · ' + progressText(items) : 'No subtasks yet');
			items
				.slice(0, 3)
				.forEach((i) =>
					line('div', (i.done ? '✓  ' : '○  ') + i.name.slice(0, 64), i.done ? 'checked' : '')
				);
			line(
				'small',
				items.length > 3
					? '+' + (items.length - 3) + ' more · Click to edit'
					: 'Click to edit · Double-click and hold to move'
			);
			let r = card.getBoundingClientRect();
			peek.hidden = false;
			let left = r.right + 10;
			if (left + peek.offsetWidth > innerWidth - 8) left = r.left - peek.offsetWidth - 10;
			peek.style.left = Math.max(8, left) + 'px';
			peek.style.top = Math.max(8, Math.min(r.top, innerHeight - peek.offsetHeight - 10)) + 'px';
			animate(peek);
		}, 320);
	};
}
function readSubs() {
	return Array.from(subs.children, (row) => ({
		id: row.dataset.id,
		name: row.children[1].value.trim(),
		done: row.children[0].checked
	})).filter((i) => i.name);
}
function refreshCount() {
	countSub.textContent = progressText(readSubs());
}
function insertSub(item) {
	let row = document.createElement('div');
	row.className = 'row subrow';
	if (item.id) row.dataset.id = item.id;
	row.innerHTML =
		'<input type=checkbox aria-label="Complete subtask"><input type=text maxlength=120 aria-label="Subtask name"><button type=button aria-label="Remove subtask">×</button>';
	let [box, field, remove] = row.children;
	box.checked = item.done;
	field.value = item.name;
	row.oninput = refreshCount;
	remove.onclick = () => {
		row.remove();
		refreshCount();
	};
	subs.append(row);
	refreshCount();
}
function appendSub() {
	if (subName.value.trim()) insertSub({ name: subName.value.trim(), done: false });
	subName.value = '';
	subName.focus();
}
document.getElementById('append').onclick = appendSub;
subName.onkeydown = (e) => {
	if (e.key === 'Enter' && !e.isComposing) {
		e.preventDefault();
		appendSub();
	}
};
function add(d, t = null) {
	closePeek();
	listIdsAtOpen = listIds;
	deleteTaskButton.hidden = !t;
	deleteConfirm.hidden = true;
	saveTaskActions.hidden = false;
	deletePrompt.textContent = textFor(t?.recurring ? 'Delete this occurrence?' : 'Delete this task?');
	taskOptions.open = false;
	taskTime.value = t?.startMinute == null ? '' :
		String(Math.floor(t.startMinute / 60)).padStart(2, '0') + ':' +
		String(t.startMinute % 60).padStart(2, '0');
	taskDuration.value = t?.durationMinutes ?? '';
	subSection.hidden = t?.kind === 'event';
	editing = t;
	entry.querySelector('h2').textContent = textFor(t ? 'Task details' : 'New task');
	entry.querySelector('.primary').textContent = textFor(t ? 'Save changes' : 'Add task');
	notes.value = t?.notes || '';
	subs.replaceChildren();
	subName.value = '';
	(t?.subs || []).forEach(insertSub);
	refreshCount();
	dest.replaceChildren(
		new Option(textFor('Scheduled task'), 'scheduled'),
		...names.flatMap((n, i) => t?.scheduledOnly ? [] : [new Option(textFor('List') + ' · ' + n, i + 7)])
	);
	dest.value = d < 7 ? 'scheduled' : String(d);
	planDate.value = key(date(d < 7 ? d : selected));
	draftOptions = knownTags();
	draftTags = t ? [...tagsOf(t)] : chosenTags.size ? [...chosenTags] : d >= 7 ? [names[d - 7]] : [];
	tagCreator.hidden = true;
	tagInput.value = '';
	drawOptions();
	dest.onchange = () => {
		let scheduled = dest.value === 'scheduled';
		syncDest();
		dateLabel.hidden = !scheduled;
		planDate.required = scheduled;
		taskOptions.hidden = !scheduled;
		taskTime.disabled = !scheduled;
		taskDuration.disabled = !scheduled;
	};
	dest.onchange();
	titleError.hidden = true;
	titleField.removeAttribute('aria-invalid');
	titleField.value = t?.name || '';
	modal.showModal();
	editBody.scrollTop = 0;
	titleField.focus({ preventScroll: true });
}
entry.onsubmit = async (e) => {
	e.preventDefault();
	if (!validateTitle()) return;
	if (!tagCreator.hidden && tagInput.value.trim()) makeNewTag();
	if (subName.value.trim()) appendSub();
	const scheduled = dest.value === 'scheduled';
	const [hour, minute] = taskTime.value.split(':').map(Number);
	const draft = {
		id: editing?.id,
		version: editing?.version,
		originalSubs: editing?.subs,
		name: titleField.value.trim(),
		tags: [...draftTags],
		notes: notes.value.trim(),
		subs: readSubs(),
		startMinute: scheduled && taskTime.value ? hour * 60 + minute : null,
		durationMinutes: scheduled && taskTime.value ? Number(taskDuration.value || 60) : null,
		date: scheduled ? planDate.value : null,
		list: scheduled ? null : listIdsAtOpen[Number(dest.value) - 7]
	};
	let reset = !matchesTags(draft);
	let id = await commit(
		(editing ? 'Task updated' : 'Task created') + (reset ? ' · Filters cleared' : ''),
		() => api.save(draft)
	);
	if (!id) return;
	modal.close();
	if (reset) chosenTags.clear();
	if ((mode === 2 && scheduled) || (mode === 0 && !scheduled)) mode = 1;
	if (scheduled) locate(new Date(draft.date + 'T12:00:00'));
	render();
	if (scheduled) reveal();
	let added = cards.get(id);
	if (added) {
		added.scrollIntoView({
			block: 'nearest',
			inline: 'nearest',
			behavior: reduce.matches ? 'instant' : 'smooth'
		});
		animate(added);
	}
};
