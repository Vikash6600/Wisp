import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const read = (p) => readFileSync(p, 'utf8');
const prototype = '../docs/prototype/';
const core = await build({
	entryPoints: ['ui/core.js'],
	bundle: true,
	write: false,
	format: 'iife',
	globalName: 'WispCore',
	// The shared date helpers import desktop notifications. EAS installs only mobile dependencies.
	external: ['@tauri-apps/plugin-notification'],
	alias: { '$lib/i18n': resolve('ui/i18n.js'), $lib: resolve('../src/lib') },
	define: { localStorage: 'window.wispStorage' },
	plugins: [
		{
			name: 'native-storage',
			setup(b) {
				b.onResolve({ filter: /^\$lib\/db$/ }, () => ({ path: 'storage', namespace: 'mobile' }));
				b.onLoad({ filter: /.*/, namespace: 'mobile' }, () => ({
					contents:
						'export const isTauriRuntime=()=>false; export function createRepository(){throw Error("Use mobile commands")}',
				}));
			},
		},
	],
});
const scripts = [
	core.outputFiles[0].text,
	read('../static/wisp/wordmark.js'),
	read(prototype + 'mobile-palettes.js'),
	read('ui/planner.js'),
	read('ui/editor.js'),
	read('ui/account.js'),
];
for (const script of scripts) new Function(script);
const html = read(prototype + 'mobile.html')
	.replace(
		/<link rel="stylesheet".*?>/,
		() =>
			`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>${read(prototype + 'mobile.css')}${read('ui/native.css')}</style>`,
	)
	.replace(/<script src=[\s\S]*<\/script>/, () =>
		scripts.map((s) => '<script>' + s.replaceAll('</script', '<\\/script') + '</script>').join('\n'),
	);
writeFileSync('generated.ts', 'export default ' + JSON.stringify(html) + ';\n');

