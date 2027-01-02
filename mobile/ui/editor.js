function edit(task, place = view === 2 ? (Object.keys(lists).find((k) => lists[k]) ?? day) : day) {
	if (task?.locked) {
		panel('Desktop task');
		el(content, 'p', '', 'Edit linked, recurring or event details in Wisp for Windows.');
		return;
	}
	panel(task ? 'Edit task' : 'New task');
	const t = task
		? structuredClone(task)
		: {
				title: '',
				place,
				time: '',
				duration: 30,
				tag: '',
				notes: '',
				subs: [],
				done: false,
				color: colors[items.length % 5],
			};
	const form = el(content, 'form');
	form.innerHTML = `
 <label>Task<input name="title" required maxlength="90" placeholder="What needs doing?"></label>
 <label>Destination<select name="dest"><option value="day">Calendar</option></select></label>
 <div id="schedule">
 <label>Date<input type="date" name="date" min="1000-01-01" max="9999-12-31" required></label>
 <div class="spread"><label>Start<input type="time" name="time"></label><label>Minutes<input type="number" name="duration" min="1" max="1440" required></label></div>
 </div>
 <label>Tag<input name="tag" maxlength="30" placeholder="Studio, Personal…" list="tags"></label><datalist id="tags"></datalist>
 <label>Notes<textarea name="notes" rows="2" placeholder="Add context or a link"></textarea></label>
 <b>Subtasks</b><div id="subs"></div>
 <div class="spread"><input id="sub" placeholder="Add a step" maxlength="90" aria-label="New subtask"><button type="button" class="square" id="plus" aria-label="Add subtask">＋</button></div>
 <div class="spread actions"><button type="button" id="remove">Delete</button><button class="primary">Save task</button></div>`;
	const f = form.elements;
	for (const k of ['title', 'tag', 'notes', 'time', 'duration']) f.namedItem(k).value = t[k];
	for (const tag of new Set(items.map((x) => x.tag).filter(Boolean))) $('#tags').append(new Option(tag, tag));
	Object.entries(lists).forEach(([i, name]) => {
		if (name) f.dest.add(new Option(name, i));
	});
	f.dest.value = lists[t.place] ? t.place : 'day';
	f.date.value = lists[t.place] ? day : t.place;
	f.dest.onchange = () => {
		const off = f.dest.value !== 'day';
		$('#schedule').hidden = off;
		for (const k of ['date', 'time', 'duration']) f[k].disabled = off;
	};
	f.dest.onchange();
	function draw() {
		$('#subs').replaceChildren();
		t.subs.forEach((s, i) => {
			const bar = el($('#subs'), 'div', 'line');
			const b = button(
				bar,
				s.done ? '✓' : '○',
				() => {
					s.done = !s.done;
					draw();
				},
				'square',
			);
			press(b, !!s.done);
			b.ariaLabel = 'Complete step';
			const field = el(bar, 'input');
			field.ariaLabel = 'Step ' + (i + 1);
			field.value = s.text;
			field.oninput = () => (s.text = field.value);
			button(
				bar,
				'×',
				() => {
					t.subs.splice(i, 1);
					draw();
				},
				'square',
			).ariaLabel = 'Remove step';
		});
	}
	function addSub() {
		if (!$('#sub').value.trim()) return;
		t.subs.push({ text: $('#sub').value.trim(), done: false });
		$('#sub').value = '';
		draw();
		enter($('#subs').lastChild);
	}
	$('#plus').onclick = addSub;
	$('#sub').onkeydown = (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			addSub();
		}
	};
	draw();
	$('#remove').hidden = !task;
	$('#remove').onclick = () => {
		sheet.close();
		mutate(
			(c) => c.deleteTask(task.id),
			true,
			() => undo('Task deleted', () => mutate((c) => c.restoreTask(task.id))),
		);
	};
	form.onsubmit = (e) => {
		e.preventDefault();
		const title = f.namedItem('title').value.trim();
		if (!title) return f.namedItem('title').focus();
		addSub();
		const scheduled = f.dest.value === 'day';
		Object.assign(t, {
			title,
			place: scheduled ? f.date.value : f.dest.value,
			time: scheduled ? f.time.value : '',
			duration: +f.duration.value || 30,
			tag: f.tag.value.trim().replace(/^#/, ''),
			notes: f.notes.value,
			subs: t.subs.filter((s) => s.text.trim()),
		});
		if (filter !== t.tag) filter = '';
		if (scheduled) day = t.place;
		view = scheduled ? 0 : 2;
		sheet.close();
		mutate(
			(c) => saveTask(c, t, task),
			true,
			(id) => {
				all('#tasks .row')
					.find((r) => r.record?.id === id)
					?.scrollIntoView({ block: 'center' });
			},
		);
	};
	if (!task) f.namedItem('title').focus();
}
async function saveTask(c, t, original) {
	const scheduled = !lists[t.place];
	const startMinute = scheduled && t.time ? Number(t.time.slice(0, 2)) * 60 + Number(t.time.slice(3)) : null;
	const fields = {
		title: t.title,
		notes: t.notes,
		tags: [t.tag, ...(t.extraTags || [])].filter(Boolean),
		startMinute,
		durationMinutes: startMinute === null ? null : t.duration,
	};
	const target = scheduled ? { scheduledDate: t.place } : { listId: t.place };
	let id = t.id;
	if (!id) id = (await c.createTask({ ...fields, ...target })).id;
	else {
		if (original.place !== t.place)
			await c.moveTask(id, {
				type: scheduled ? 'day' : 'list',
				...target,
				startMinute,
				durationMinutes: fields.durationMinutes,
			});
		await c.updateTask(id, fields);
	}
	for (const old of original?.subs || [])
		if (!t.subs.some((s) => s.id === old.id)) await c.deleteTask(old.id);
	for (const s of t.subs) {
		const old = original?.subs.find((v) => v.id === s.id);
		if (!s.id) s.id = (await c.createTask({ parentId: id, title: s.text })).id;
		else if (old?.text !== s.text) await c.updateTask(s.id, { title: s.text });
		if (!!old?.done !== !!s.done) await c.toggleTask(s.id, !!s.done);
	}
	return id;
}
