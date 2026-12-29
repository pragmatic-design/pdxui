import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, tick } from './helpers';
import { compareText } from '../../src/diff-viewer/model';
import type { ReviewLine } from '../../src/diff-viewer/review';
import '../../src/diff-viewer/pdx-diff-viewer.pdx';

function setup() {
    const host = Object.assign(document.createElement('pdx-diff-viewer'), {
        original: 'a\nb\nc\nd\nold\n', modified: 'a\nb\nc\nd\n<svg>\n', context: 1, layout: 'unified',
    });
    document.body.appendChild(host);
    return host as typeof host & {
        goTo(side: string, line: number): boolean;
        selection: ReviewLine | null;
        nextChange(): void;
        source: ReturnType<typeof compareText> | null;
    };
}

describe('pdx-diff-viewer', () => {
    beforeEach(cleanup);

    it('can reveal a folded line, preserve a selection across layout and reject missing lines', async () => {
        const el = setup();
        await tick();
        expect(el.querySelector('[data-part=fold]')).toBeTruthy();
        expect(el.goTo('after', 2)).toBe(true);
        await tick();
        expect(el.selection).toMatchObject({ side: 'after', line: 2, text: 'b\n' });
        el.layout = 'split';
        await tick();
        expect(el.goTo('before', 9)).toBe(false);
        expect(el.selection?.line).toBe(2);
        expect(el.querySelector('[data-part=sheet] svg')).toBeNull();
        expect(el.querySelector('[data-part=sheet]')?.textContent).toContain('<svg>');
    });

    it('uses a supplied comparison and resets the cursor when the document changes', async () => {
        const el = setup();
        await tick();
        el.nextChange();
        await tick();
        expect(el.selection?.line).toBe(5);
        el.source = compareText('cat', 'car');
        await tick();
        expect(el.selection).toBeNull();
        expect(el.querySelector('[data-part=sheet] mark')?.textContent).toBe('t');
        expect(el.goTo('after', 1)).toBe(true);
        await tick();
        expect(el.selection?.text).toBe('car');
    });
});
