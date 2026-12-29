// @vitest-environment node
import { expect, it } from 'vitest';
import { computed, signal } from '../src/index';
import { createFormatter, getLocale } from '../src/i18n';
import { renderToString } from '../src/server';

it('updates a local preview without changing the app or another preview', () => {
    const outer = getLocale()();
    const language = signal('it-IT');
    const local = createFormatter(language);
    const fixed = createFormatter('en-US');
    const quantity = computed(() => local.number(1234.5));
    const message = '{count, plural, one {# item} few {# few} other {# items}} · {total}';
    const italian = new Intl.NumberFormat('it-IT');
    expect(quantity()).toBe(italian.format(1234.5));
    expect(local.message(message, { count: 1234, total: 1234.5 })).toBe(italian.format(1234) + ' items · ' + italian.format(1234.5));
    expect(fixed.number(1234.5)).toBe('1,234.5');
    language.set('ar-EG');
    const three = new Intl.NumberFormat('ar-EG').format(3);
    expect(local.message(message, { count: 3, total: 3 })).toBe(three + ' few · ' + three);
    expect(quantity()).toBe(new Intl.NumberFormat('ar-EG').format(1234.5));
    expect(fixed.number(1234.5)).toBe('1,234.5');
    expect(getLocale()()).toBe(outer);
});

it('preserves placeholders between plural blocks and leaves an unfinished block intact', () => {
    const f = createFormatter('en');
    const line = '{who} · {n, plural, one {# seat} other {# seats}} for {who} · {m, plural, other {# days}}';
    expect(f.message(line, { who: 'Ada', n: 1, m: 2 })).toBe('Ada · 1 seat for Ada · 2 days');
    expect(f.message(line + ' {k, plural, one {x}', { who: 'Ada', n: 2, m: 4 }))
        .toBe('Ada · 2 seats for Ada · 4 days {k, plural, one {x}');
});

it('keeps currency, dates and relative time scoped inside overlapping SSR requests', async () => {
    const instant = new Date('2026-03-01T00:30:00Z');
    const date = { dateStyle: 'medium', timeZone: 'UTC' } as const;
    const currency = { style: 'currency', currency: 'EUR' } as const;
    async function request(language: string) {
        const f = createFormatter(language);
        await Promise.resolve();
        return renderToString(() => [
            getLocale()(), f.date(instant, date), f.number(12.5, currency), f.relative(-1, 'day'),
        ].join('/'), { locale: 'de', messages: {} });
    }
    const languages = ['it-IT', 'en-US', 'ar-EG'];
    expect(await Promise.all(languages.map(request))).toEqual(languages.map(loc => [
        'de', new Intl.DateTimeFormat(loc, date).format(instant), new Intl.NumberFormat(loc, currency).format(12.5),
        new Intl.RelativeTimeFormat(loc, { numeric: 'auto' }).format(-1, 'day'),
    ].join('/')));
});
