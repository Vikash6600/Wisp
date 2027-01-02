import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import html from '../generated.ts';

const browser = await chromium.launch({ channel: process.env.WISP_BROWSER || 'msedge' });
try {
	for (const [width, height, top, bottom] of [
		[320, 568, 24, 24],
		[360, 800, 24, 48],
		[393, 852, 59, 34],
		[430, 932, 54, 34],
		[768, 1024, 24, 20],
	]) {
		const page = await browser.newPage({
			viewport: { width, height },
			isMobile: true,
			hasTouch: true,
			reducedMotion: width === 360 ? 'no-preference' : 'reduce',
		});
		page.setDefaultTimeout(7000);
		const errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.addInitScript(
			({ top, bottom }) => {
				window.ReactNativeWebView = {
					postMessage(message) {
						const { action, id, data } = JSON.parse(message);
						if (action === 'appearance') return;
						if (action === 'login') return window.receive({ id, value: 'test@example.org' });
						if (action === 'files') {
							localStorage.polls = String(Number(localStorage.polls || 0) + 1);
							if (localStorage.polls === '1') return window.receive({ id, error: 'Network request failed' });
							const paths = localStorage.snapshot ? ['snapshots/latest.wtd'] : [];
							return window.receive({ id, value: { paths, revision: String(paths.length) } });
						}
						if (action === 'read') return window.receive({ id, value: localStorage.snapshot });
						if (action === 'save') localStorage.planner = data;
						if (action === 'pref') localStorage[data.key] = data.value;
						if (action === 'open') window.setInsets({ top, bottom, left: 0, right: 0 });
						window.receive({
							id,
							value:
								action === 'open'
									? {
											raw: localStorage.planner,
											auto: true,
											connected: !!localStorage.connected,
											theme: Number(localStorage.theme) || 0,
											compact: localStorage.compact === 'true',
										}
									: true,
						});
					},
				};
			},
			{ top, bottom },
		);
		await page.route('https://wisp.invalid/', (route) =>
			route.fulfill({ contentType: 'text/html', body: html }),
		);
		await page.goto('https://wisp.invalid/');
		const q = (s) => page.locator(s);
		const tap = async (s) => q(s).first().tap();
		const fill = (s, v) => q(s).fill(v);
		await tap('#content .primary');
		const bounds = await page.evaluate(() =>
			['main', '#tools', 'footer', 'article'].map((s) => {
				const el = document.querySelector(s),
					r = el.getBoundingClientRect();
				return [r.top, r.bottom, el.scrollWidth - el.clientWidth];
			}),
		);
		assert.deepEqual(bounds[0], [0, height, 0]);
		assert.ok(bounds[1][0] >= top && bounds[2][1] <= height - bottom);
		assert.equal(
			await page.evaluate(() => document.getAnimations().some((a) => a.animationName === 'drift')),
			width === 360,
		);
		await tap('#add');
		await fill('[name=title]', 'Review sketches');
		await fill('#sub', 'Outline');
		await fill('[name=tag]', 'Wrong');
		await tap('#clearTag');
		assert.equal(await q('[name=tag]').inputValue(), '');
		await fill('[name=tag]', 'Studio');
		assert.ok(await q('[name=time]').isDisabled());
		await tap('#tomorrowDate');
		await tap('#todayDate');
		await tap('#toggleTime');
		await fill('[name=time]', '00:00');
		await fill('[name=duration]', '');
		await tap('#toggleTime');
		assert.ok(await q('[name=duration]').isDisabled());
		assert.equal(await q('[name=time]').inputValue(), '');
		await tap('#toggleTime');
		await fill('[name=time]', '23:55');
		await tap('.actions .primary');
		await q('#tasks .row').waitFor();
		await tap('#search');
		await fill('#content input', 'outline');
		await tap('#content .check');
		await page.keyboard.press('Escape');
		assert.equal(await q('#tasks .check').getAttribute('aria-pressed'), 'true');
		await tap('#switch button:last-child');
		assert.match(await q('#tasks time').innerText(), /\+1/);
		await tap('#tasks .edit');
		await tap('#toggleTime');
		await tap('.actions .primary');
		await q('#tasks time').waitFor({ state: 'detached' });
		await tap('#tasks .edit');
		assert.ok(await q('#timeFields').isHidden());
		assert.equal(await q('[name=tag]').inputValue(), 'Studio');
		await page.keyboard.press('Escape');
		await tap('footer button:nth-child(2)');
		assert.equal(await q('.group').count(), 7);
		await tap('footer button:last-child');
		await tap('#add');
		await fill('#content input', 'L'.repeat(32));
		await tap('#content .primary');
		await q('.group').waitFor();
		await tap('.group .square');
		await fill('[name=title]', 'T'.repeat(90));
		await tap('.actions .primary');
		await q('#tasks .row').waitFor();
		assert.ok(await q('article').evaluate((el) => el.scrollWidth <= el.clientWidth));
		await tap('#tasks .edit');
		await tap('#remove');
		await tap('#toast button');
		await q('#tasks .row').waitFor();
		await tap('.group .spread button');
		await tap('form .spread button');
		await q('#tasks .group').waitFor({ state: 'detached' });
		await tap('#date');
		await tap('#content .menu');
		await q('#tasks .row').waitFor();
		await tap('#themes');
		for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9]) await tap('.grid button:nth-child(' + i + ')');
		await tap('#content .wrap button:last-child');
		for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 9]) await tap('.grid button:nth-child(' + i + ')');
		await tap('#content .primary');
		await page.reload();
		await q('#tasks .row').waitFor();
		assert.equal(await q('body').getAttribute('class'), 'light');
		assert.equal(await q('dialog').isVisible(), false);
		await tap('#filter');
		await tap('#content .chip:nth-child(2)');
		await q('#tasks>.chip').waitFor();
		await tap('#search');
		await fill('#content input', 'New idea');
		await tap('#content .chip');
		assert.equal(await q('[name=title]').inputValue(), 'New idea');
		assert.equal(await q('[name=tag]').inputValue(), 'Studio');
		await page.keyboard.press('Escape');
		await tap('#tasks>.chip');
		await tap('#date');
		await tap('[aria-label="Next month"]');
		await tap('.month button');
		await tap('#home');
		await tap('#settings');
		await tap('#content .menu:nth-child(5)');
		await q('#cloud').waitFor();
		await page.keyboard.press('Escape');
		const date = await q('#date').innerText();
		await page.clock.setFixedTime(new Date(Date.now() + 86400000));
		await page.evaluate(() => window.onResume());
		assert.notEqual(await q('#date').innerText(), date);
		assert.equal(await q('h1').innerText(), 'Today');
		if (width === 320) {
			const snapshot = await page.evaluate(async () => {
				const desktop = await window.WispCore.open(null);
				await desktop.cmd.createTask({ title: 'From desktop', scheduledDate: window.key(new Date()) });
				localStorage.clear();
				localStorage.connected = 'true';
				return JSON.stringify(await desktop.cmd.exportSyncSnapshot());
			});
			await page.reload();
			await page.waitForFunction(() => localStorage.polls === '1');
			await tap('#add');
			await fill('[name=title]', 'Unfinished draft');
			await page.evaluate((data) => {
				localStorage.snapshot = data;
				window.onResume();
			}, snapshot);
			await page.waitForTimeout(1100);
			assert.equal(await q('[name=title]').inputValue(), 'Unfinished draft');
			assert.equal(await page.evaluate(() => localStorage.polls), '1');
			await page.keyboard.press('Escape');
			await page.getByText('From desktop', { exact: true }).first().waitFor();
		}
		assert.deepEqual(errors, []);
		console.log(width, height, 'passed');
		await page.close();
	}
} finally {
	await browser.close();
}
