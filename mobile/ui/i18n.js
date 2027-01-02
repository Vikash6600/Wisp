import en from '../../src/lib/i18n/locales/en.json';
export const t = (key, args = {}) => (en[key] || key).replace(/\{(\w+)\}/g, (_, k) => args[k] ?? _);
