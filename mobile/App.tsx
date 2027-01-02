import React, { useEffect, useRef } from 'react';
import { Alert, AppState, BackHandler, StatusBar } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { openDatabaseSync } from 'expo-sqlite';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import html from './generated';
import { googleSession, unavailable } from './google';

const origin = 'https://wisp.invalid/';
const source = { html, baseUrl: origin };
// Android posts a serialized origin while iOS reports a document URL.
const isLocal = (url: string) => url === origin || url === 'https://wisp.invalid' || url === 'about:blank';
const db = openDatabaseSync('wisp.db');
db.execSync('CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
function get(key: string) {
	return db.getFirstSync<{ value: string }>('SELECT value FROM state WHERE key=?', key)?.value ?? null;
}
function put(key: string, value: string) {
	db.runSync('INSERT OR REPLACE INTO state(key,value) VALUES(?,?)', key, value);
}
const session = googleSession();
async function dispatch(action: string, data: any) {
	switch (action) {
		case 'open':
			return {
				raw: get('planner'),
				theme: Number(get('theme')),
				compact: get('compact') === 'true',
				auto: get('auto') !== 'false',
				connected: get('connected') === 'true',
				unavailable,
			};
		case 'save':
			put('planner', data);
			return true;
		case 'pref':
			if (!['theme', 'compact', 'auto'].includes(data.key)) throw Error('Invalid preference');
			put(data.key, String(data.value));
			return true;
		case 'login': {
			if (data.silent && get('connected') !== 'true') throw Error('Sign in first.');
			const user = await session.login(data.silent, get('owner'));
			put('owner', user.id);
			put('connected', 'true');
			return user.email;
		}
		case 'logout':
			await session.logout();
			put('connected', 'false');
			return true;
		case 'files':
			return session.drive.refresh();
		case 'read':
			return session.drive.read(data);
		case 'append':
			await session.drive.append(data.path, data.body);
			return true;
		default:
			throw Error('Unknown mobile request');
	}
}

export default function App() {
	return (
		<SafeAreaProvider>
			<Planner />
		</SafeAreaProvider>
	);
}
function Planner() {
	const insets = useSafeAreaInsets();
	const [light, setLight] = React.useState(false);
	const applyInsets = React.useCallback(() => {
		web.current?.injectJavaScript('window.setInsets?.(' + JSON.stringify(insets) + ');true;');
	}, [insets]);
	useEffect(applyInsets, [applyInsets]);
	const web = useRef<WebView<{}>>(null);
	useEffect(() => {
		const back = BackHandler.addEventListener('hardwareBackPress', () => {
			web.current?.injectJavaScript(
				"if(document.querySelector('dialog').open) document.querySelector('dialog').close(); else window.ReactNativeWebView.postMessage(JSON.stringify({action:'back'}));true;",
			);
			return true;
		});
		const active = AppState.addEventListener('change', (state) => {
			if (state === 'active') web.current?.injectJavaScript('window.onResume?.();true;');
		});
		return () => {
			back.remove();
			active.remove();
		};
	}, []);
	async function message(event: WebViewMessageEvent) {
		const { data, url } = event.nativeEvent;
		if (!isLocal(url)) return;
		let request: { id: number; action: string; data: unknown; light?: boolean };
		try {
			request = JSON.parse(data);
		} catch {
			return;
		}
		if (!request || typeof request !== 'object') return;
		if (request.action === 'appearance') {
			setLight(request.light === true);
			return;
		}
		if (request.action === 'open') applyInsets();
		if (request.action === 'back') {
			BackHandler.exitApp();
			return;
		}
		if (!Number.isSafeInteger(request.id)) return;
		function respond(value: unknown, error?: string) {
			web.current?.injectJavaScript(
				'window.receive?.(' + JSON.stringify({ id: request.id, value, error }) + ');true;',
			);
		}
		try {
			respond(await dispatch(request.action, request.data));
		} catch (e) {
			respond(null, e instanceof Error ? e.message : 'Mobile operation failed');
		}
	}
	return (
		<>
			<StatusBar barStyle={light ? 'dark-content' : 'light-content'} />
			<WebView<{}>
				ref={web}
				onLoadEnd={applyInsets}
				automaticallyAdjustContentInsets={false}
				contentInsetAdjustmentBehavior="never"
				bounces={false}
				overScrollMode="never"
				setBuiltInZoomControls={false}
				source={source}
				originWhitelist={['*']}
				onShouldStartLoadWithRequest={(r) => isLocal(r.url)}
				allowFileAccess={false}
				javaScriptCanOpenWindowsAutomatically={false}
				onMessage={message}
				onError={() => Alert.alert('Could not open Wisp')}
				onContentProcessDidTerminate={() => web.current?.reload()}
				style={{ backgroundColor: '#111d42' }}
			/>
		</>
	);
}
