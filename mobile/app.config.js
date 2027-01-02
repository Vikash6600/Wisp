const ios = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const projectId = process.env.EAS_PROJECT_ID || 'c6f83a2a-47a5-4906-b040-ddcdc2a798bb';
module.exports = {
	extra: { eas: { projectId } },
	owner: process.env.EXPO_OWNER || 'vikash0066',
	name: 'Wisp',
	slug: 'wisp-mobile',
	scheme: 'wispmobile',
	version: '0.1.1',
	orientation: 'portrait',
	backgroundColor: '#111d42',
	icon: './assets/icon.png',
	android: {
		package: 'app.wisp.planner',
		versionCode: 2,
		adaptiveIcon: {
			foregroundImage: './assets/adaptive-icon.png',
			backgroundColor: '#000000',
		},
	},
	ios: { bundleIdentifier: 'app.wisp.planner' },
	plugins: [
		'expo-sqlite',
		['expo-dev-client', { toolsButton: false, skipOnboarding: true, showMenuAtLaunch: false }],
		'./withWindowsPaths',
		...(ios
			? [['@react-native-google-signin/google-signin', { iosUrlScheme: ios.split('.').reverse().join('.') }]]
			: []),
	],
};
