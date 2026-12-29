import { describe, expect, it } from 'vitest';
import { effect } from '@pdxui/core';
import { createBlockDocument } from '../../src/block-editor/document';

const draft = () => createBlockDocument({ version: 1, lines: ['North', 'South'] });

describe('block document', () => {
    it('migrates the prototype and keeps its media references as data', () => {
        const input = { version: 2, blocks: [{ id: 2, type: 'image', ref: 'local:7' }] };
        const file = createBlockDocument(input);
        input.blocks[0].ref = 'replaced';
        file.edit(0, 'At dusk');
        expect(file.snapshot()).toEqual({ version: 2, blocks: [{ id: 2, type: 'image', ref: 'local:7', text: 'At dusk' }] });
        expect(createBlockDocument(file.snapshot()).snapshot()).toEqual(file.snapshot());
        expect(draft().snapshot().blocks).toEqual([
            { id: 0, type: 'text', text: 'North' },
            { id: 1, type: 'text', text: 'South' },
        ]);
    });

    it('rejects invalid input without merging keys, discarding attachments or accepting newer formats', () => {
        for (const data of [
            {}, { version: 3, blocks: [] }, { version: 1, lines: [3] },
            ...[
                [{ type: 'text', id: 1, text: '' }, { type: 'text', id: '1', text: '' }],
                [{ type: 'heading', id: ' ', text: '' }], [{ type: 'video', id: 1, text: 'foo' }],
                [{ type: 'image', id: 2, text: '' }], [{ type: 'task', id: 1, text: 'a', checked: 'false' }],
                [{ type: 'text', id: 0, text: 0 }], [{ type: 'text', id: 0, text: 'x', html: '<b>x</b>' }],
            ].map(blocks => ({ version: 2, blocks })),
        ]) expect(() => createBlockDocument(data)).toThrow();
    });

    it('edits one row independently and keeps the structure stable until a structural change', () => {
        const file = createBlockDocument({ version: 1, lines: Array(10000).fill('a') });
        const rows = file.rows();
        const seen: string[] = [];
        const stop = effect(() => { seen.push(file.rows()[0].content().text); });
        file.edit(9999, 'last');
        expect(file.rows()).toBe(rows);
        expect(rows[9999].content().text).toBe('last');
        expect(seen).toEqual(['a']);
        file.move(9999, 0);
        expect(file.rows()[0]).toBe(rows[9999]);
        expect(seen).toEqual(['a', 'last']);
        stop();
    });

    it('groups adjacent typing, splits a selection and restores both text and caret on undo', () => {
        const file = draft();
        file.edit(0, 'North!', true);
        file.edit(0, 'North!!', true);
        file.split(0, 3, 5);
        const id = file.rows()[1].id;
        expect(file.rows().map(row => row.content().text)).toEqual(['Nor', '!!', 'South']);
        file.undo();
        expect(file.rows()[0].content().text).toBe('North!!');
        expect(file.cursor()).toEqual({ index: 0, start: 3, end: 5 });
        file.undo();
        expect(file.rows()[0].content().text).toBe('North');
        file.redo();
        file.redo();
        expect(file.rows()[1].id).toBe(id);
        expect(file.cursor()).toEqual({ index: 1, start: 0, end: 0 });
        file.join(1);
        expect(file.rows()[0].content().text).toBe('Nor!!');
        expect(file.cursor().start).toBe(3);
        file.undo();
        expect(file.rows()[1].id).toBe(id);
    });

    it('resets tasks on split, ends empty lists, and never silently joins away an image', () => {
        const file = draft();
        file.convert(0, 'task');
        file.toggle(0);
        file.split(0, 5);
        expect(file.rows()[0].content()).toMatchObject({ type: 'task', checked: true });
        expect(file.rows()[1].content()).toMatchObject({ type: 'task', checked: false });
        file.split(1, 0);
        expect(file.rows()[1].content().type).toBe('text');
        file.insert(2, { type: 'image', ref: 'asset-1', text: 'cover' });
        expect(file.join(2)).toBe(false);
        expect(file.join(3)).toBe(false);
        expect(() => file.convert(2, 'text')).toThrow();
        expect(file.rows()).toHaveLength(4);
    });

    it('makes multi-line paste and duplicate/move independent undo steps', () => {
        const file = draft();
        file.paste(0, 1, 3, 'a\r\nb\nc');
        expect(file.rows().map(row => row.content().text)).toEqual(['Na', 'b', 'cth', 'South']);
        file.duplicate(0);
        file.move(1, 4);
        expect(new Set(file.rows().map(r => r.id)).size).toBe(5);
        expect(file.rows()[4].content().text).toBe('Na');
        for (let i = 0; i < 3; i++) expect(file.undo()).toBe(true);
        expect(file.snapshot()).toEqual(draft().snapshot());
        expect(file.canUndo()).toBe(false);
        file.insert(2, { type: 'code', text: '' });
        file.paste(2, 0, 0, 'if (a) {\n}');
        expect(file.rows()[2].content().text).toBe('if (a) {\n}');
        expect(file.canRedo()).toBe(false);
    });

    it('retains a writable paragraph when deleting the last block and validates before mutation', () => {
        const file = createBlockDocument();
        expect(file.rows()).toHaveLength(1);
        file.edit(0, 'Keep');
        for (const op of [() => file.split(0, 9), () => file.move(0, 1), () => file.remove(-1),
            () => file.insert(1, { type: 'image', text: '', ref: '' }), () => file.toggle(0)]) expect(op).toThrow();
        expect(file.revision()).toBe(1);
        file.remove(0);
        expect(file.rows()[0].content()).toEqual({ type: 'text', text: '' });
        file.undo();
        expect(file.rows()[0].content().text).toBe('Keep');
    });

    it('can reverse a mixed editing session and replay it without regenerating identities', () => {
        const file = createBlockDocument({ version: 2, blocks: [
            { id: '1', type: 'text', text: 'Start' }, { id: '4', type: 'quote', text: 'Quote' },
            { id: 2, type: 'image', ref: 'asset-1' },
        ] }, { limit: 600 });
        const states = [file.snapshot()];
        let seed = 43;
        function pick(n: number) {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed % n;
        }
        for (let i = 0; i < 500; i++) {
            const count = file.rows().length;
            const index = pick(count);
            const block = file.rows()[index].content();
            const revision = file.revision();
            const op = pick(9);
            if (op === 0) file.move(index, pick(count));
            else if (op === 1) file.duplicate(index);
            else if (op === 2) file.join(index);
            else if (op === 3 && block.type !== 'image') file.convert(index, 'task');
            else if (op === 4) file.split(index, pick(block.text.length + 1));
            else if (op === 5 || count > 25) file.remove(index);
            else if (op === 6 && block.type === 'task') file.toggle(index);
            else if (op === 7) file.paste(index, 0, block.text.length, 'a\nb');
            else file.edit(index, block.text + i);
            if (file.revision() !== revision) states.push(file.snapshot());
            expect(new Set(file.rows().map(r => String(r.id))).size).toBe(file.rows().length);
        }
        for (let i = states.length - 2; i >= 0; i--) {
            expect(file.undo()).toBe(true);
            expect(file.snapshot()).toEqual(states[i]);
        }
        expect(file.undo()).toBe(false);
        for (const snapshot of states.slice(1)) {
            expect(file.redo()).toBe(true);
            expect(file.snapshot()).toEqual(snapshot);
        }
        expect(file.redo()).toBe(false);
    });
});
