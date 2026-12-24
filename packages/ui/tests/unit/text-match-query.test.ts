import { expect, it } from 'vitest';
import { matchRanges, prepareTextMatch } from '../../src/shared/text-match';

it.each(['it', 'tr', 'de', 'sv'])('a reusable single-term search agrees with highlighting in %s', locale => {
    const labels = ['Café', 'cafe\u0301', 'İstanbul', 'Isparta', 'straße', 'åland', 'Roma', ''];
    for (const q of ['cafe', 'i', 'I', 'ß', 'a', 'å', ' rom ', '  ']) {
        const match = prepareTextMatch(q, locale);
        for (const label of labels) {
            expect(match(label)).toBe(matchRanges(label, q, { locale }).length > 0);
        }
    }
});
