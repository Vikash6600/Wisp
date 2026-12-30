import { readFileSync } from 'node:fs';
import { sentrySvelteKit } from '@sentry/sveltekit/vite';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
	version?: string;
};
const host = process.env.TAURI_DEV_HOST;

function desktopGoogleDefines(raw: string | undefined) {
	if (raw === undefined) return {};
	try {
		const client = JSON.parse(raw).installed;
		if (
			typeof client?.client_id === 'string' &&
			/^[\w-]+\.apps\.googleusercontent\.com$/.test(client.client_id) &&
			typeof client.client_secret === 'string' &&
			client.client_secret.trim()
		) {
			return {
				'import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID': JSON.stringify(client.client_id),
				'import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_SECRET': JSON.stringify(client.client_secret)
			};
		}
	} catch {
		// JSON parser errors can include credential fragments.
	}
	throw new Error('Set the WISP_GOOGLE_DESKTOP_JSON Actions secret to the complete Google Desktop OAuth client JSON.');
}

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');

	return {
		plugins: [
			sentrySvelteKit({
				org: 'weektodo',
				project: 'weektodo-frontend',
				authToken: env.SENTRY_AUTH_TOKEN,
				autoUploadSourceMaps: Boolean(env.SENTRY_AUTH_TOKEN)
			}),
			tailwindcss(),
			sveltekit()
		],
		define: {
			...desktopGoogleDefines(process.env.WISP_RELEASE_GOOGLE_JSON),
			'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version ?? '3.0.0')
		},
		optimizeDeps: {
			exclude: ['@sentry/sveltekit']
		},
		build: {
			rollupOptions: {
				output: {
					onlyExplicitManualChunks: true,
					manualChunks(id: string) {
						if (id.includes('/src/lib/i18n/locales/'))
							return 'language-' + id.split('/').pop()?.split('.')[0];
					}
				}
			}
		},
		clearScreen: false,
		server: {
			port: 1420,
			strictPort: true,
			host: host || false,
			hmr: host
				? {
						protocol: 'ws',
						host,
						port: 1421
					}
				: undefined,
			watch: {
				ignored: ['**/src-tauri/**']
			}
		}
	};
});
