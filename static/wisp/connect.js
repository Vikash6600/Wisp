const actions = {
	settings: showSettings,
	newTask: () => {
		syncDay();
		add(mode === 2 && names.length ? 7 : selected);
	},
	clearTags,
	closeList: () => listModal.close(),
	previousMonth: () => shiftMonth(-1),
	nextMonth: () => shiftMonth(1),
	calendarToday: () => {
		calendar.close();
		move(null);
	},
	closeCalendar: () => calendar.close(),
	closeTask: () => modal.close(),
	closeSettings: () => themes.close(),
	themes: () => showPane(false),
	sync: () => showPane(true),
	glass: () => family(false),
	solid: () => family(true),
	calendar: openCalendar,
	previousWeek: () => move(-1),
	today: () => move(null),
	nextWeek: () => move(1)
};
// This view is hosted by WispPlanner.svelte. All planner data comes from the parent.
let api,
	listIds = [],
	busy = false,
	lastAnchor,
	undoAction;
function locationFor(d) {
	return d < 7 ? { date: key(date(d)), list: null } : { date: null, list: listIds[d - 7] };
}
document.addEventListener('click', (event) => {
	const button = event.target.closest('[data-action]');
	if (button) actions[button.dataset.action]();
});
document.addEventListener('keydown', (e) => {
	if (document.querySelector('dialog[open]') || e.defaultPrevented) return;
	if (!e.ctrlKey && !e.metaKey && !e.altKey) {
		if (['1', '2', '3'].includes(e.key)) return switchView(Number(e.key) - 1);
	}
	if ((e.ctrlKey || e.metaKey) && e.key === ',') {
		e.preventDefault();
		showSettings();
	}
});
tools.onclick = () => api.tools('menu');
account.onclick = () => {
	themes.close();
	api.tools('account');
};
function confirmTaskDeletion(show) {
	deleteConfirm.hidden = !show;
	saveTaskActions.hidden = show;
	if (show) keepTask.focus();
	else if (!deleteTaskButton.hidden) deleteTaskButton.focus();
}
deleteTaskButton.onclick = () => confirmTaskDeletion(true);
keepTask.onclick = () => confirmTaskDeletion(false);
confirmDelete.onclick = async () => {
	const task = editing;
	const deleted = await commit(textFor(task.recurring ? 'Occurrence deleted' : 'Task deleted'),
		() => api.remove(task.id, task.version));
	if (deleted) modal.close();
};
modal.addEventListener('cancel', (event) => {
	if (deleteConfirm.hidden) return;
	event.preventDefault();
	confirmTaskDeletion(false);
});
syncOptions.onclick = () => {
	themes.close();
	api.tools('sync');
};
workspace.onclick = () => {
	themes.close();
	api.workspace();
};
function showError(message) {
	const dialog = document.querySelector('dialog[open]');
	if (!dialog?.querySelector('form')) return notify(message, false);
	let alert = dialog.querySelector('.saveError');
	if (!alert) {
		alert = document.createElement('small');
		alert.className = 'saveError';
		alert.role = 'alert';
		dialog.querySelector('form').prepend(alert);
	}
	alert.textContent = message;
}
async function commit(message, action) {
	if (busy) return;
	busy = true;
	const form = document.querySelector('dialog[open] form');
	if (form) form.inert = true;
	try {
		const result = await action();
		undoAction = result.undo;
		notify(message, !!undoAction);
		return result.id || true;
	} catch (error) {
		showError(error.message || 'Could not save changes.');
		render();
	} finally {
		busy = false;
		if (form) form.inert = false;
	}
}
reverse.onclick = () => {
	if (undoAction)
		commit('Change undone', async () => {
			await undoAction();
			return {};
		});
};
async function navigate(old) {
	await api.navigate(key(date(selected)));
	reveal();
	animate(grid, Math.sign(week - old) * 22);
}
let listIdsAtOpen;
modal.addEventListener('close', () => {
	modal.querySelector('.saveError')?.remove();
});
listModal.addEventListener('close', () => listModal.querySelector('.saveError')?.remove());
window.connectPlanner = (host) => {
	api = host;
	return (state) => {
		const first = !lastAnchor;
		const languageChanged = first || document.documentElement.lang !== state.locale;
		document.documentElement.lang = state.locale;
		visibleDays = Array.from({ length: 7 }, (_, i) => i).filter((i) =>
			state.visibleDays.includes((state.start + i) % 7)
		);
		if (!visibleDays.length) visibleDays = [0, 1, 2, 3, 4, 5, 6];
		grid.style.setProperty('--count', visibleDays.length);
		if (languageChanged) localize();
		const changed = first || lastAnchor !== state.anchor || offset !== 7 - state.start;
		lastAnchor = state.anchor;
		offset = 7 - state.start;
		now = new Date(state.today + 'T12:00:00');
		todayIndex = (now.getDay() + offset) % 7;
		if (changed) locate(new Date(state.anchor + 'T12:00:00'));
		for (let i = 0; i < 7; i++)
			days[i] = date(i).toLocaleDateString(state.locale, { weekday: 'long' });
		const theme = presets.findIndex(([name]) => name === state.theme);
		if (first || theme !== active) selectTheme(theme < 0 ? 1 : theme, false);
		listIds = state.lists.map((l) => l.id);
		names.splice(0, names.length, ...state.lists.map((l) => l.name));
		colors.splice(
			0,
			colors.length,
			...state.lists.map((l, i) =>
				/^#[a-f0-9]{6}$/i.test(l.color) ? l.color : Object.values(hues)[i % 8]
			)
		);
		tasks = state.tasks.filter((t) => !state.hideCompleted || !t.done).map((t) => ({ ...t, week }));
		closePeek();
		render();
		document.body.inert = false;
		if (changed) requestAnimationFrame(reveal);
	};
};
