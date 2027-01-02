const pending = new Map();
let failedSync = false;
let syncedRevision, syncedPlanner;
const pollDelay = 10000;
let retryDelay = 0;
let seq = 0,
	core,
	email = '',
	auto = true,
	syncTimer,
	syncing = false,
	passphrase = '',
	status = '',
	unavailable = '';
function native(action, data) {
	return new Promise((resolve, reject) => {
		const id = ++seq;
		pending.set(id, { resolve, reject });
		window.ReactNativeWebView.postMessage(JSON.stringify({ id, action, data }));
	});
}
window.receive = ({ id, error, value }) => {
	const call = pending.get(id);
	if (!call) return;
	pending.delete(id);
	if (error) call.reject(Error(error));
	else call.resolve(value);
};
function pref(key, value) {
	native('pref', { key, value }).catch(failure);
}
function failure(e) {
	panel('Could not finish');
	el(content, 'p', '', e.message);
}
async function project() {
	const snap = await core.cmd.exportSyncSnapshot();
	lists = {};
	archived.clear();
	for (const l of snap.lists) {
		if (l.deletedAt) continue;
		if (l.isArchived) archived.set(l.id, l.title);
		else lists[l.id] = l.title;
	}
	const children = new Map();
	for (const t of snap.tasks) {
		if (!t.parentId || t.deletedAt) continue;
		if (!children.has(t.parentId)) children.set(t.parentId, []);
		children.get(t.parentId).push({ id: t.id, text: t.title, done: t.completed });
	}
	items = snap.tasks
		.filter(
			(t) => !t.parentId && !t.isSkipped && (t.scheduledDate || lists[t.listId] || archived.has(t.listId)),
		)
		.sort((a, b) => a.sortOrder - b.sortOrder)
		.map((t, i) => ({
			id: t.id,
			title: t.title,
			place: t.listId || t.scheduledDate,
			notes: t.notes || '',
			deleted: !!t.deletedAt,
			time:
				t.startMinute == null
					? ''
					: String(Math.floor(t.startMinute / 60)).padStart(2, '0') +
						':' +
						String(t.startMinute % 60).padStart(2, '0'),
			duration: t.durationMinutes ?? 30,
			done: t.completed,
			subs: children.get(t.id) || [],
			archived: archived.has(t.listId),
			tag: t.tags?.[0] || '',
			extraTags: t.tags?.slice(1) || [],
			color: colors[i % colors.length],
			locked: !!(t.recurrenceId || t.linkedListId || t.linkedSpaceId || t.kind === 'event'),
			event: t.kind === 'event',
		}));
}
let queue = Promise.resolve();
function mutate(action, redraw = true, after) {
	queue = queue.then(async () => {
		let previous = core.read();
		try {
			const result = await action(core.cmd);
			await native('save', core.read());
			previous = core.read();
			if (redraw) {
				await project();
				render(0, true);
			}
			after?.(result);
			schedule();
		} catch (e) {
			core = await WispCore.open(previous);
			await project();
			render();
			failure(e);
		}
	});
}
function schedule(delay = 1200) {
	clearTimeout(syncTimer);
	if (auto && email) syncTimer = setTimeout(() => sync(false), delay);
}
function cloud() {
	panel('Cloud sync');

	const box = el(content, 'div');
	box.id = 'cloud';
	el(box, 'b', '', 'Google Drive');
	el(
		box,
		'p',
		'',
		email || 'Keep this planner on your phone or connect the Google account you use in Wisp for Windows.',
	);
	el(box, 'p', '', unavailable || status || 'Only Wisp’s private Drive app folder is accessible.');
	if (unavailable) return;
	if (syncing) {
		el(box, 'p', '', 'Syncing…');
		return;
	}
	const secret = el(box, 'input');
	secret.placeholder = 'Sync passphrase (if encrypted)';
	secret.type = 'password';
	secret.autocomplete = 'off';
	secret.ariaLabel = 'Sync passphrase';
	secret.value = passphrase;
	el(
		box,
		'p',
		'',
		'Use the same passphrase as Windows. Leave blank for unencrypted sync. Passphrases stay in memory until sign-out or restart.',
	);
	const go = button(
		box,
		email ? 'Sync now' : 'Continue with Google',
		async () => {
			go.disabled = true;
			passphrase = secret.value.trim();
			try {
				if (!email) {
					email = await native('login', { silent: false });
					if (!sheet.open || !box.isConnected) {
						auto = false;
						pref('auto', false);
						return;
					}
				}
				await sync(true);
			} catch (e) {
				status = e.message;
				if (sheet.open && box.isConnected) cloud();
			}
		},
		'primary',
	);
	if (email) {
		menu('Auto-sync', auto ? 'On' : 'Off', () => {
			passphrase = secret.value.trim();
			auto = !auto;
			pref('auto', auto);
			schedule();
			cloud();
		});
		menu('Sign out', 'Keep planner on device', async () => {
			try {
				await native('logout');
				clearTimeout(syncTimer);
				email = passphrase = status = '';
				syncedRevision = syncedPlanner = undefined;
				cloud();
			} catch (e) {
				failure(e);
			}
		});
	}
}
async function sync(manual) {
	if (syncing || !email) return;
	if (!manual && (!auto || sheet.open || document.hidden)) {
		schedule(pollDelay);
		return;
	}
	syncing = true;
	failedSync = false;
	if (manual) cloud();
	const job = queue.then(async () => {
		const before = core.read();
		let checking = true;
		try {
			const { paths: files, revision } = await native('files');
			checking = false;
			if (retryDelay) status = '';
			retryDelay = 0;
			if (!manual && (!auto || sheet.open || document.hidden)) return;
			if (!manual && revision === syncedRevision && before === syncedPlanner) return;
			const adapter = {
				id: 'google-drive',
				list: async (prefix) => files.filter((p) => p.startsWith(prefix + '/')),
				read: async (path) => {
					if (!files.includes(path)) return null;
					const body = await native('read', path);
					if (!body) throw Error('Cloud file changed. Try again.');
					return new TextEncoder().encode(body);
				},
				write: (path, bytes) => native('append', { path, body: new TextDecoder().decode(bytes) }),
				delete: async () => {
					throw Error('Mobile cannot prune cloud files.');
				},
			};
			await WispCore.verifyDrive(files, adapter, passphrase);
			const options = { commands: core.cmd, passphrase };
			// Pull first so an encrypted or unreadable remote never receives a plain upload.
			const pull = await WispCore.runSyncCycle(adapter, { ...options, direction: 'download' });
			await WispCore.runSyncCycle(adapter, { ...options, direction: 'upload' });
			await native('save', core.read());
			syncedRevision = revision;
			syncedPlanner = core.read();
			status = 'Synced ' + new Date().toLocaleTimeString();
			if (pull.pulledOps || pull.appliedSnapshot) {
				await project();
				render(0, true);
			}
		} catch (e) {
			if (!manual && checking && /network|timed? ?out|aborted|Drive returned (429|5\d\d)/i.test(e.message)) {
				retryDelay = Math.min(120000, retryDelay ? retryDelay * 2 : 20000);
				status = 'Drive is temporarily unavailable. Wisp will retry automatically.';
				return;
			}
			retryDelay = 0;
			failedSync = true;
			core = await WispCore.open(before);
			status = /cifrad|contrase/i.test(e.message)
				? 'Check the sync passphrase and encryption settings in Windows.'
				: e.message;
			auto = false;
			pref('auto', false);
		} finally {
			syncing = false;
			if (sheet.open && $('#cloud')) cloud();
			if (failedSync && !sheet.open) {
				undo('Sync paused', cloud);
				document.querySelector('#toast button').textContent = 'Review';
			}
			schedule(retryDelay || pollDelay);
		}
	});
	queue = job.catch(failure);
	await queue;
}
sheet.addEventListener('close', () => schedule(750));
window.onResume = () => {
	refreshDate();
	schedule(750);
};
function adjustKeyboard() {
	const viewport = window.visualViewport;
	if (!viewport) return;
	const gap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
	document.documentElement.style.setProperty('--ime', gap + 'px');
	if (
		sheet.open &&
		sheet.contains(document.activeElement) &&
		document.activeElement.matches('input,textarea')
	) {
		requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: 'nearest' }));
	}
}
window.visualViewport?.addEventListener('resize', adjustKeyboard);
async function boot() {
	const prefs = await native('open');
	unavailable = prefs.unavailable;
	auto = prefs.auto;
	core = await WispCore.open(prefs.raw);
	if (!prefs.raw) await native('save', core.read());
	applyTheme(presets[prefs.theme] ? prefs.theme : 0);
	document.body.classList.toggle('compact', prefs.compact);
	await project();
	render(1);
	enter(nav);
	enter($('aside'), 2);
	if (!prefs.raw && !prefs.connected && !items.length && !Object.keys(lists).length) {
		panel('Welcome to Wisp');
		el(content, 'p', '', 'Start with an empty planner or sync your existing tasks from Google Drive.');
		button(content, 'Continue on this device', () => sheet.close(), 'primary');
		menu('Google Drive', unavailable ? 'Setup' : 'Connect', cloud);
	}
	if (prefs.connected && !unavailable) {
		try {
			email = await native('login', { silent: true });
			schedule();
		} catch (e) {
			status = e.message;
		}
	}
}
boot().catch(failure);
