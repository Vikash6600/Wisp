export const starterTags = ['Design', 'Work', 'Personal', 'Health'];

export function normalizeTags(input: unknown): string[] {
	if (!Array.isArray(input)) return [];
	const unique = new Map<string, string>();
	for (const value of input) {
		if (typeof value !== 'string') continue;
		const name = value.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').slice(0, 32);
		if (name && !unique.has(name.toLowerCase())) unique.set(name.toLowerCase(), name);
		if (unique.size === 12) break;
	}
	return [...unique.values()];
}

export function parseStoredTags(value?: string): string[] {
	try { return normalizeTags(JSON.parse(value ?? '[]')); } catch { return []; }
}
