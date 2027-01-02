import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { Drive } from './drive';

const scope = 'https://www.googleapis.com/auth/drive.appdata';
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const isGo = Constants.executionEnvironment === 'storeClient';
export const unavailable = isGo
	? 'Install a Wisp development build for Google sign-in. Expo Go supports offline planning.'
	: Platform.OS === 'ios' && !iosClientId
		? 'Set the iOS OAuth client ID and rebuild Wisp.'
		: '';

function sdk() {
	if (unavailable) throw Error(unavailable);
	const { GoogleSignin } =
		require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
	return GoogleSignin;
}

export function googleSession() {
	let drive: Drive | undefined;
	let account: { email: string; id: string } | undefined;
	async function login(silent: boolean, bound: string | null) {
		const api = sdk();
		api.configure({ scopes: [scope], ...(iosClientId ? { iosClientId } : {}) });
		if (Platform.OS === 'android' && !silent) await api.hasPlayServices();
		const result = silent ? await api.signInSilently() : await api.signIn();
		if (result.type !== 'success') throw Error('Sign-in was cancelled or expired.');
		const { id, email } = result.data.user;
		if (!id || (bound && bound !== id)) {
			await api.signOut();
			throw Error('This planner belongs to another Google account. Sign in with the original account.');
		}
		if (!result.data.scopes.includes(scope)) {
			if (silent) throw Error('Sign in again to allow Drive access.');
			const consent = await api.addScopes({ scopes: [scope] });
			if (consent?.type !== 'success' || !consent.data.scopes.includes(scope))
				throw Error('Drive app data permission is required.');
		}
		account = { id, email };
		drive = new Drive(async () => {
			if (api.getCurrentUser()?.user.id !== id) throw Error('Google account changed. Sign in again.');
			return (await api.getTokens()).accessToken;
		});
		return account;
	}
	return {
		login,
		async logout() {
			await sdk().signOut();
			drive = undefined;
			account = undefined;
		},
		get drive() {
			if (!drive) throw Error('Sign in with Google first.');
			return drive;
		},
		get account() {
			return account;
		},
	};
}
