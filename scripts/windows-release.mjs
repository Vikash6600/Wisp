import { existsSync, copyFileSync, readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve, delimiter } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

if (process.platform !== 'win32') throw new Error('Use Windows to build Wisp.');
const installer = process.argv.includes('--installer');
const tools = join(process.env.LOCALAPPDATA, 'Wisp', 'Rust-1.101.0', 'bin');
if (existsSync(join(tools, 'cargo.exe'))) {
	process.env.PATH = tools + delimiter + process.env.PATH;
	process.env.CARGO_HOME ??= join(process.env.LOCALAPPDATA, 'Wisp', 'cargo');
}
if (process.env.WISP_GOOGLE_DESKTOP_JSON) {
	const client = JSON.parse(readFileSync(process.env.WISP_GOOGLE_DESKTOP_JSON, 'utf8')).installed;
	if (!client?.client_id?.endsWith('.apps.googleusercontent.com'))
		throw new Error('Expected Google Desktop app client JSON.');
	process.env.VITE_GOOGLE_OAUTH_CLIENT_ID = client.client_id;
	process.env.VITE_GOOGLE_OAUTH_CLIENT_SECRET = client.client_secret || '';
}
process.env.VITE_WISP_LOCAL_RELEASE = 'true';
const config = 'src-tauri/tauri.portable.conf.json';
const tauri = resolve('node_modules/@tauri-apps/cli/tauri.js');
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const meta = JSON.parse(
	execFileSync(
		'cargo',
		['metadata', '--no-deps', '--format-version', '1', '--manifest-path', 'src-tauri/Cargo.toml'],
		{ encoding: 'utf8' }
	)
);
run(tauri, 'build', '--config', config, '--no-bundle');
run('scripts/package-windows-exe.mjs');
const outputs = ['Wisp.exe'];
if (installer) {
	run(tauri, 'bundle', '--config', config, '--bundles', 'nsis');
	const folder = join(
		meta.target_directory,
		process.env.CARGO_BUILD_TARGET || '',
		'release',
		'bundle',
		'nsis'
	);
	const version = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8')).version;
	const builds = readdirSync(folder).filter(
		(n) => n.startsWith('Wisp_' + version + '_') && n.endsWith('-setup.exe')
	);
	if (builds.length !== 1) throw new Error('Expected one Wisp installer for ' + version);
	copyFileSync(join(folder, builds[0]), join('dist', builds[0]));
	outputs.push(builds[0]);
}
writeFileSync(
	'dist/SHA256SUMS.txt',
	outputs
		.map(
			(name) =>
				createHash('sha256')
					.update(readFileSync(join('dist', name)))
					.digest('hex') +
				'  ' +
				name +
				'\n'
		)
		.join('')
);
console.log(outputs.join(', ') + ' ready in dist');
