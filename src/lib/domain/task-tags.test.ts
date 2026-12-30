import { describe, expect, it } from 'vitest';
import { normalizeTags, parseStoredTags } from './task-tags';

describe('task tags', () => {
	it('normalizes custom names and deduplicates without losing display casing', () => {
		expect(normalizeTags([' #Work ', 'work', '  Home   tasks ', 5, ''])).toEqual(['Work', 'Home tasks']);
	});

	it('handles legacy and corrupt SQLite rows', () => {
		expect(parseStoredTags()).toEqual([]);
		expect(parseStoredTags('invalid')).toEqual([]);
		expect(parseStoredTags('["Work","Personal"]')).toEqual(['Work', 'Personal']);
	});
});
