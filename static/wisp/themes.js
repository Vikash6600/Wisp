function paint(sky, n, scale = 1) {
	let [, tones, glow, hills] = presets[n];
	let w = 1800,
		h = 1150,
		c = sky.getContext('2d'),
		seed = 41,
		r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	sky.width = w * scale;
	sky.height = h * scale;
	c.scale(scale, scale);
	function wash(g, colors) {
		colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
		c.fillStyle = g;
		c.fillRect(0, 0, w, h);
	}
	wash(c.createLinearGradient(0, 0, 0, h), tones);
	wash(c.createRadialGradient(1280, 495, 0, 1280, 495, 810), glow);
	for (let i = 0; i < 490; i++) {
		c.fillStyle = 'rgba(255,255,255,' + r() * 0.65 + ')';
		c.fillRect(r() * w, r() * 365, 1.6, 1.6);
	}
	for (let j = 0; j < 6; j++) {
		let y = 360 + j * 76;
		let a = Array.from(
			{ length: 1801 },
			(_, x) => y - 155 * Math.cos(x / 340 + j * 0.57) + Math.sin(x / 98 + j * 3) * 43
		);
		for (let step = 140; step > 1; step /= 2) {
			let v = r(),
				b = r();
			for (let x = 0; x < w; x++) {
				if (x % Math.ceil(step) == 0) {
					v = b;
					b = r();
				}
				a[x] += (v - 0.5 + ((b - v) * (x % Math.ceil(step))) / Math.ceil(step)) * step * 0.64;
			}
		}
		c.fillStyle = hills[j];
		c.beginPath();
		c.moveTo(0, h);
		a.forEach((v, x) => c.lineTo(x, v));
		c.lineTo(w, h);
		c.fill();
	}
	if (scale < 1) return;
	let pix = c.getImageData(0, 0, w, h);
	for (let i = 0; i < pix.data.length; i += 4) {
		let n = (r() - 0.5) * 10;
		for (let j = 0; j < 3; j++) pix.data[i + j] += n;
	}
	c.putImageData(pix, 0, 0);
}
const presets = [
	[
		'Twilight',
		'142455 5267ad b596da ffae94 5d6498 232d58 10142b',
		'ffefbb ff917b99 e073b300',
		'7769a6 55578f 424882 283b70 192956 111d42',
		'ededff'
	],
	[
		'Aurora',
		'021d30 086366 26aa92 77f3c0 337298 0c334a 041623',
		'c5ffe4 46ffd677 3be2ba00',
		'318b93 246077 174966 103951 092836 041c2b',
		'a7ffe2'
	],
	[
		'Ember',
		'351328 95344b f37f55 ffcb81 b84846 552131 240f1e',
		'fff4bb ff992699 ff442200',
		'bd5550 983849 70233e 532038 40152a 270f20',
		'ffdbc5'
	],
	[
		'Glacier',
		'17355c 498fc2 a6dcef dcfbff 81bbde 4873aa 102644',
		'ffffff c0eeff88 61bbff00',
		'6899ba 4476a3 325884 264369 153453 0d2139',
		'cef6ff'
	],
	[
		'Orchid',
		'301552 763eae cd86f7 ffabd9 a665c5 562474 230e3c',
		'ffdbff f667de99 ef21cf00',
		'994db5 743592 592376 451b68 341451 220f36',
		'f6dfff'
	],
	[
		'Graphite',
		'111218 434954 898e99 c5c6cb 6f7079 32363d 111318',
		'ffffff d1d2d555 aaaaaa00',
		'797e87 5b5f69 404351 30343e 20232a 111218',
		'f3f4f8'
	],
	[
		'Jade',
		'0b2426 2c6553 94b984 f0df98 5e8b62 264e3a 0d211e',
		'fffacf d0eb8077 a7db4d00',
		'62815f 416f57 265748 1c443d 12342e 091f1e',
		'dcfacc'
	],
	[
		'Rosewood',
		'441b37 9f4363 f29ca4 f7cab2 b46d84 692a4d 33172b',
		'fff6da ffaeac99 fa609900',
		'b4637e 954667 713454 522440 391931 281323',
		'ffdfeb'
	],
	[
		'Midnight',
		'05071c 151c54 2e42ac 6b8dff 143690 121e58 030820',
		'b4dfff 539aff99 124dff00',
		'243b8e 1c2d72 111f55 0a143d 070f2b 05091c',
		'ccdeff'
	]
].map(([name, ...p]) => [name, ...p.map((s) => s.split(' ').map((v) => '#' + v))]);
const solidStart = presets.length;
const flats = [
	['True Black', '#000000', '#080808', '#151515', '#fafafa', '#ffffff'],
	['Dark', '#141416', '#1d1d20', '#29292e', '#f6f6f7', '#c4b5fd'],
	['Slate', '#101921', '#192631', '#233442', '#eff6ff', '#8dd8ff'],
	['Navy', '#090f25', '#101a36', '#1a294b', '#f1f4ff', '#aabaff'],
	['Forest', '#081a16', '#102720', '#19362e', '#eefcf5', '#8fe6ba'],
	['Plum', '#1e1225', '#2c1c34', '#402c4a', '#fff2ff', '#f1b8f9'],
	['White', '#ffffff', '#ffffff', '#f3f4f6', '#17171b', '#22242a'],
	['Ivory', '#faf6eb', '#fffdf5', '#f4eddf', '#30281e', '#754327'],
	['Mist', '#edf2f8', '#ffffff', '#e6eef7', '#172539', '#284f9c']
];
flats.forEach(([name, base, panel, tile, fg, accent]) =>
	presets.push([name, [base, panel, tile, fg], [], Array(6).fill(base), [accent]])
);
function family(solid) {
	Array.from(choices.children).forEach((b, i) => (b.hidden = i >= solidStart !== solid));
	document
		.querySelectorAll('#family button')
		.forEach((b, i) => b.setAttribute('aria-pressed', Boolean(i) === solid));
}
function swatch(canvas, n) {
	if (n < solidStart) return paint(canvas, n, 0.13);
	let [, base, panel, tile, fg, accent] = flats[n - solidStart],
		c = canvas.getContext('2d');
	canvas.width = 234;
	canvas.height = 149;
	function rect(x, y, w, h, r, color) {
		c.fillStyle = color;
		c.beginPath();
		c.roundRect(x, y, w, h, r);
		c.fill();
	}
	rect(0, 0, 234, 149, 0, base);
	rect(29, 23, 176, 108, 12, panel);
	rect(43, 37, 22, 22, 11, accent);
	rect(76, 45, 67, 7, 3, fg);
	for (let y of [70, 96]) {
		rect(42, y, 150, 21, 6, tile);
		rect(51, y + 7, 7, 7, 4, accent);
		rect(65, y + 8, y === 70 ? 80 : 55, 5, 2, fg);
	}
}
let active = 1;
if (!presets[active]) active = 0;
function selectTheme(n, animateChange = true) {
	active = n;
	let [name, tones, , hills, accent] = presets[n];
	document.body.style.setProperty('--ink', hills[5]);
	document.body.style.setProperty('--haze', hills[2]);
	document.body.style.setProperty('--accent', accent[0]);
	currentTheme.textContent = name;
	palette.title = 'Settings · ' + name;
	Array.from(choices.children).forEach((b, i) => b.setAttribute('aria-pressed', i === n));
	let flat = n >= solidStart,
		was = document.body.classList.contains('solid');
	family(flat);
	if (!flat) {
		for (let key of ['base', 'fg', 'panel', 'tile']) document.body.style.removeProperty('--' + key);
	}
	document.body.classList.toggle('solid', flat);
	document.body.classList.toggle('light', flat && n >= solidStart + 6);
	if (flat) {
		['base', 'panel', 'tile', 'fg'].forEach((key, i) =>
			document.body.style.setProperty('--' + key, tones[i])
		);
		currentTheme.textContent = name;
	}
	if (animateChange && !reduce.matches && !flat && !was) {
		let old = document.createElement('canvas');
		old.width = sky.width;
		old.height = sky.height;
		old.getContext('2d').drawImage(sky, 0, 0);
		old.style.cssText =
			'position:fixed;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none';
		sky.after(old);
		old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }).onfinish =
			() => old.remove();
	}
	if (!flat) paint(sky, n);
	if (animateChange) api.theme(name);
}
presets.forEach(([name], i) => {
	let b = document.createElement('button'),
		pic = document.createElement('canvas');
	b.append(pic, name);
	choices.append(b);
	swatch(pic, i);
	b.onclick = () => selectTheme(i);
});
