// The matcher pdx-highlight and pdx-autocomplete share (#1680): where a query occurs in a text,
// case- and accent-insensitive by the locale's collation (Intl.Collator, sensitivity base), not by
// toLowerCase, which leaves "cafe" and "Café" apart.
import { describe, it, expect } from 'vitest';
import { matchRanges, highlightParts, textMatches } from '../../src/shared/text-match';

describe('matchRanges', () => {
    it('"cafe" matches "Café": case and accents fold', () => {
        expect(matchRanges('Café au lait', 'cafe')).toEqual([[0, 4]]);
        expect(matchRanges('ÉCOLE', 'ecole')).toEqual([[0, 5]]);
    });

    it('every occurrence, or the first with matchAll false', () => {
        expect(matchRanges('Milan, Milano', 'mil')).toEqual([[0, 3], [7, 10]]);
        expect(matchRanges('Milan, Milano', 'mil', { matchAll: false })).toEqual([[0, 3]]);
    });

    it('several terms, in the order they occur', () => {
        expect(matchRanges('red green blue', ['blue', 'red'])).toEqual([[0, 3], [10, 14]]);
    });

    it('overlapping and touching terms merge into one range', () => {
        expect(matchRanges('abcdef', ['abc', 'cde'])).toEqual([[0, 5]]);
        expect(matchRanges('abcdef', ['ab', 'cd'])).toEqual([[0, 4]]);
    });

    it('ignoreCase false keeps case apart, and still folds accents', () => {
        expect(matchRanges('Café cafe', 'cafe', { ignoreCase: false })).toEqual([[5, 9]]);
        expect(matchRanges('café', 'cafe', { ignoreCase: false })).toEqual([[0, 4]]);
    });

    it('Turkish dotted and dotless i fold by the Turkish collation, and the range stays in the text\'s units (#1686)', () => {
        // `'İ'.toLowerCase()` is two code units, `i` + U+0307: a matcher that lowercased would find
        // "istanbul" one unit off, or not at all. The collation compares the letters instead.
        expect(matchRanges('İstanbul', 'istanbul', { locale: 'tr' })).toEqual([[0, 8]]);
        expect(matchRanges('Ankara, İzmir', 'izmir', { locale: 'tr' })).toEqual([[8, 13]]);
        expect(highlightParts('İstanbul', 'istanbul', { locale: 'tr' }).map((p) => p.text).join('')).toBe('İstanbul');
    });

    it('an empty or blank query matches nothing', () => {
        expect(matchRanges('anything', '')).toEqual([]);
        expect(matchRanges('anything', ['  ', ''])).toEqual([]);
    });
});

describe('highlightParts', () => {
    it('splits the text into plain and matched parts that join back to it', () => {
        const parts = highlightParts('Café au lait', 'cafe');
        expect(parts).toEqual([{ text: 'Café', match: true }, { text: ' au lait', match: false }]);
        expect(parts.map((p) => p.text).join('')).toBe('Café au lait');
    });

    it('no match is one plain part', () => {
        expect(highlightParts('Rome', 'mil')).toEqual([{ text: 'Rome', match: false }]);
    });
});

describe('textMatches', () => {
    it('says whether the query occurs at all', () => {
        expect(textMatches('Crème brûlée', 'creme')).toBe(true);
        expect(textMatches('Crème brûlée', 'tart')).toBe(false);
    });
});
