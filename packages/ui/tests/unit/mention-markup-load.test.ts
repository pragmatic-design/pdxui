// pdx-mention reads back the markup it writes (#1555).
//
// A form submits each mention as `@[Label](value)` and getMentionMarkup() returns it, but a value set
// from outside was taken as plain text with no mention: a saved comment opened for editing showed the
// markup literally, and its mentions were gone. A value is read for that markup now: each
// `trigger[Label](value)` for one of the component's triggers is `trigger` + `Label` in the text and a
// mention range, and the markup it gives back is the value it was given.
import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/mention/pdx-mention.pdx';

type Mention = HTMLElement & {
    value: string;
    getMentions(): { value: string; label: string; trigger: string }[];
    getMentionMarkup(): string;
};
const area = (el: HTMLElement) => el.querySelector('textarea') as HTMLTextAreaElement;
const tags = (el: HTMLElement) => [...el.querySelectorAll('.pdx-mention-tag')].map((t) => t.textContent);

const SAVED = 'Thanks @[Alice](u1) for the review';

describe('pdx-mention: a value with mention markup', () => {
    beforeEach(cleanup);

    it('given before the frame is built: the text shows the label, the mention names its value', async () => {
        const el = await mount('pdx-mention', { value: SAVED }) as Mention;
        await tick(50);
        expect(area(el).value).toBe('Thanks @Alice for the review');
        expect(el.getMentions()).toEqual([{ value: 'u1', label: 'Alice', trigger: '@' }]);
        expect(tags(el)).toEqual(['@Alice']);
        expect(el.getMentionMarkup()).toBe(SAVED);
    });

    it('set from outside after the build: the same, and the mention is where its label is', async () => {
        const el = await mount('pdx-mention', {}) as Mention;
        await tick(50);
        el.value = 'Ping @[Bob Smith](bob) and @[Alice](u1).';
        await tick(10);
        expect(area(el).value).toBe('Ping @Bob Smith and @Alice.');
        expect(el.getMentions().map((m) => m.value)).toEqual(['bob', 'u1']);
        expect(tags(el)).toEqual(['@Bob Smith', '@Alice']);
        expect(el.getMentionMarkup()).toBe('Ping @[Bob Smith](bob) and @[Alice](u1).');
    });

    it('only its own triggers: "#[x](y)" with trigger "@" stays text', async () => {
        const el = await mount('pdx-mention', { value: 'See #[x](y) and @[Al](a)' }) as Mention;
        await tick(50);
        expect(area(el).value).toBe('See #[x](y) and @Al');
        expect(el.getMentions().map((m) => m.value)).toEqual(['a']);
    });

    it('another trigger it was given is read too', async () => {
        const el = await mount('pdx-mention', { trigger: '@,#', value: 'Tag #[design](t9)' }) as Mention;
        await tick(50);
        expect(area(el).value).toBe('Tag #design');
        expect(el.getMentions()).toEqual([{ value: 't9', label: 'design', trigger: '#' }]);
    });

    it('text with no markup is kept as it is, with no mention', async () => {
        const el = await mount('pdx-mention', { value: 'Hello @Alice, [see](this)' }) as Mention;
        await tick(50);
        expect(area(el).value).toBe('Hello @Alice, [see](this)');
        expect(el.getMentions()).toEqual([]);
        expect(el.getMentionMarkup()).toBe('Hello @Alice, [see](this)');
    });
});
