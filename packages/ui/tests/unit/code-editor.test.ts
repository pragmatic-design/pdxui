import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from './helpers';
import { createCodeDocument, type CodeDocument } from '../../src/code-editor/document';
import '../../src/code-editor/pdx-code-editor.pdx';

function open(props: object) {
    const host = Object.assign(document.createElement('pdx-code-editor'), props) as HTMLElement & {
        getDocument(): CodeDocument;
        file: CodeDocument | null;
        value: string;
        readonly: boolean;
        undo(): boolean;
        redo(): boolean;
        goTo(line: number, column?: number): void;
    };
    document.body.append(host);
    const command = (name: string) => host.querySelector<HTMLButtonElement>('[data-command="' + name + '"]')!;
    return { host, command };
}

describe('code editor', () => {
    afterEach(cleanup);

    it('synchronizes a string without resetting local undo or echoing external changes', async () => {
        const { host } = open({ value: 'a\r\nb' });
        const edited = vi.fn();
        host.addEventListener('pdx-edit', edited);
        const doc = host.getDocument();
        expect(doc.slice()).toBe('a\nb');
        doc.replace(2, 3, 'two');
        expect(host.value).toBe('a\r\ntwo');
        expect(host.getDocument()).toBe(doc);
        expect(host.undo()).toBe(true);
        expect(host.value).toBe('a\r\nb');
        expect(edited).toHaveBeenCalledTimes(2);
        host.value = 'new';
        await vi.waitFor(() => expect(host.getDocument().slice()).toBe('new'));
        expect(host.undo()).toBe(false);
        expect(edited).toHaveBeenCalledTimes(2);
    });

    it('switches documents without changing their history, reveals a line and respects readonly', async () => {
        const file = createCodeDocument('one\ntwo');
        const next = createCodeDocument('other');
        const { host, command } = open({ file });
        host.goTo(2, 2);
        expect(file.selection().head).toBe(5);
        file.replace(0, 3, '1');
        expect(command('undo').disabled).toBe(false);
        expect(host.value).toBe('');
        host.file = next;
        await vi.waitFor(() => expect(host.getDocument()).toBe(next));
        file.undo();
        expect(host.getDocument().slice()).toBe('other');
        next.replace(0, 5, 'second');
        host.readonly = true;
        await vi.waitFor(() => expect(command('undo').disabled).toBe(true));
        expect(host.undo()).toBe(false);
        expect(next.slice()).toBe('second');
    });

    it('searches past the rendered area, replaces all literal matches and undoes in one step', async () => {
        const file = createCodeDocument('abc\n'.repeat(1000) + 'target\nnot\ntarget');
        const { host, command } = open({ file });
        command('find').click();
        const field = (type: string, value: string) => {
            const input = host.querySelector<HTMLInputElement>('[data-field="' + type + '"]')!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        };
        field('find', 'target');
        command('next').click();
        expect(file.selection()).toEqual({ anchor: 4000, head: 4006 });
        command('previous').click();
        expect(file.selection()).toEqual({ anchor: 4011, head: 4017 });
        field('replacement', '$&');
        command('all').click();
        expect(file.slice(4000)).toBe('$&\nnot\n$&');
        expect(host.undo()).toBe(true);
        expect(file.slice(4000)).toBe('target\nnot\ntarget');
    });
});
