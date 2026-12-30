// Translate only fixed interface strings. Never rewrite a user title, note or tag.
const keys = {
	Settings: 'settings',
	Account: 'accountTitle',
	Today: 'today',
	'Previous week': 'prevWeek',
	'Next week': 'nextWeek',
	'Previous month': 'prevMonth',
	'Next month': 'nextMonth',
	'Choose date': 'selectDate',
	'New list': 'newList',
	'Task lists': 'searchSectionLists',
	Lists: 'searchSectionLists',
	List: 'viewList',
	'Create list': 'aiActionCreateList',
	Color: 'color',
	Close: 'close',
	Cancel: 'cancel',
	Undo: 'undo',
	'Task details': 'tourStep4Title',
	'Add task': 'addKindTask',
	Notes: 'notes',
	Subtasks: 'subtasks',
	'Scheduled for': 'moveTabDate',
	'Scheduled task': 'taskLabel',
	'More options': 'moreOptions',
	More: 'moreOptions',
	'Cloud sync': 'sectionSync',
	Themes: 'theme',
	'Manage Google Drive sync →': 'syncTabGoogleDrive',
	'No matching tasks in this view.': 'searchNoResults',
	'What needs doing?': 'addTaskPlaceholder',
	'Add context, links or reminders': 'notesPlaceholder',
	'New subtask': 'newSubtaskPlaceholder',
	'List name': 'newListPlaceholder',
	'Close task editor': 'closeTaskEditor',
	'＋ Add': 'aiActionCreate',
	Add: 'aiActionCreate',
	'Close settings': 'close',
	'Close list editor': 'close'
};
const extra = {
	en: 'Week|Overview|New task|All tasks|Clear filters|Tags|New tag|Save changes|Fit week|Auto-fit|Glass|Solid|Add subtask',
	de: 'Woche|Übersicht|Neue Aufgabe|Alle Aufgaben|Filter löschen|Tags|Neuer Tag|Speichern|Einpassen|Automatisch|Glas|Einfarbig|Unteraufgabe hinzufügen',
	es: 'Semana|Resumen|Nueva tarea|Todas las tareas|Borrar filtros|Etiquetas|Nueva etiqueta|Guardar cambios|Ajustar semana|Autoajuste|Cristal|Sólido|Añadir subtarea',
	fr: 'Semaine|Aperçu|Nouvelle tâche|Toutes les tâches|Effacer les filtres|Étiquettes|Nouvelle étiquette|Enregistrer|Ajuster|Automatique|Verre|Uni|Ajouter une sous-tâche',
	hi: 'सप्ताह|अवलोकन|नया कार्य|सभी कार्य|फ़िल्टर हटाएँ|टैग|नया टैग|बदलाव सहेजें|सप्ताह फिट करें|ऑटो फिट|काँच|ठोस|उपकार्य जोड़ें',
	it: 'Settimana|Panoramica|Nuova attività|Tutte le attività|Cancella filtri|Etichette|Nuova etichetta|Salva|Adatta|Automatico|Vetro|Tinta unita|Aggiungi sottoattività',
	ja: '週|概要|新しいタスク|すべてのタスク|絞り込み解除|タグ|新しいタグ|変更を保存|週を表示|自動調整|ガラス|単色|サブタスクを追加',
	ko: '주간|개요|새 작업|모든 작업|필터 지우기|태그|새 태그|변경 사항 저장|주 맞춤|자동 맞춤|유리|단색|하위 작업 추가',
	pt: 'Semana|Visão geral|Nova tarefa|Todas as tarefas|Limpar filtros|Etiquetas|Nova etiqueta|Salvar|Ajustar|Automático|Vidro|Sólido|Adicionar subtarefa',
	ru: 'Неделя|Обзор|Новая задача|Все задачи|Сбросить фильтры|Метки|Новая метка|Сохранить|По ширине|Авто|Стекло|Цвет|Добавить подзадачу',
	tr: 'Hafta|Genel bakış|Yeni görev|Tüm görevler|Filtreleri temizle|Etiketler|Yeni etiket|Kaydet|Haftayı sığdır|Otomatik|Cam|Düz|Alt görev ekle',
	uk: 'Тиждень|Огляд|Нове завдання|Усі завдання|Очистити фільтри|Мітки|Нова мітка|Зберегти|За шириною|Авто|Скло|Колір|Додати підзавдання',
	zh: '周|概览|新建任务|全部任务|清除筛选|标签|新标签|保存更改|适应周宽|自动调整|玻璃|纯色|添加子任务'
};
const originals = new WeakMap();
function textFor(source) {
	const locale = document.documentElement.lang;
	if (locale === 'en') return source;
	if (Object.hasOwn(keys, source)) return api.t(keys[source]);
	const index = extra.en.split('|').indexOf(source);
	return extra[locale]?.split('|')[index] || source;
}
function translateStatic(root) {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (
			node.parentElement.closest(
				'#range,#choices,#currentTheme,#storageSummary,#subs,.choices,.choice,#tagOptions'
			)
		)
			continue;
		const original = originals.get(node) ?? node.data;
		originals.set(node, original);
		const label = original.trim().replace(/^＋ /, '');
		if (label) node.data = original.replace(label, textFor(label));
	}
	for (const item of root.querySelectorAll('[placeholder],[aria-label]')) {
		for (const attr of ['placeholder', 'aria-label']) {
			if (!item.hasAttribute(attr)) continue;
			const key = 'source-' + attr;
			if (!item.hasAttribute(key)) item.setAttribute(key, item.getAttribute(attr));
			item.setAttribute(attr, textFor(item.getAttribute(key)));
		}
	}
}
function localize() {
	for (const root of document.querySelectorAll(
		'header,#dock,#board .separator,#noMatch,#themes,#modal,#listModal,#calendar .row,#reverse'
	))
		translateStatic(root);
}
