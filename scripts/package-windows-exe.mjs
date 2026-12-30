import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

if (process.platform !== 'win32') {
	throw new Error('Package the Windows executable on a Windows build machine.');
}

const manifestPath = resolve('src-tauri', 'Cargo.toml');
const metadata = JSON.parse(execFileSync('cargo', [
	'metadata', '--format-version', '1', '--no-deps', '--manifest-path', manifestPath
], { encoding: 'utf8' }));
const binary = metadata.packages
	.find((entry) => entry.name === 'weektodo')
	?.targets.find((target) => target.kind.includes('bin'));
if (!binary) throw new Error('Could not find the WeeklyTracker desktop binary.');

const target = process.env.CARGO_BUILD_TARGET;
const source = join(metadata.target_directory, ...(target ? [target] : []), 'release', binary.name + '.exe');
const output = resolve('dist', 'Wisp.exe');
mkdirSync(dirname(output), { recursive: true });
copyFileSync(source, output);
console.log('Windows executable saved to ' + output);
