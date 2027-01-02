const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withWindowsPaths(config) {
	if (process.platform !== 'win32') return config;
	return withAppBuildGradle(config, (mod) => {
		// Keep enough room for CMake's hash and filename while staying under Ninja's Windows path limit.
		const flag = '-DCMAKE_OBJECT_PATH_MAX=248';
		const gradle = mod.modResults;
		if (!gradle.contents.includes(flag)) {
			gradle.contents = gradle.contents.replace(
				/defaultConfig\s*\{/,
				(start) => start + '\n        externalNativeBuild { cmake { arguments "' + flag + '" } }',
			);
		}
		return mod;
	});
};
