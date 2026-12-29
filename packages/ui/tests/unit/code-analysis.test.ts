import { describe, expect, it, vi } from 'vitest';
import { createCodeDocument } from '../../src/code-editor/document';
import { watchCode, type CodeIssue } from '../../src/code-editor/analysis';
import { codeWorker } from '../../src/code-editor/worker';

describe('code analysis', () => {
    it('coalesces edits, cancels work and drops obsolete issues even when the provider ignores abort', async () => {
        vi.useFakeTimers();
        try {
            const file = createCodeDocument('first');
            const publish = vi.fn(), fail = vi.fn();
            const jobs: { signal: AbortSignal; text: string; done: (issues: CodeIssue[]) => void }[] = [];
            const stop = watchCode(file, (request, signal) => new Promise(done => {
                jobs.push({ signal, text: request.text, done });
            }), publish, fail);
            await vi.runAllTimersAsync();
            file.replace(0, 5, 'second');
            file.replace(0, 6, 'third');
            expect(jobs[0].signal.aborted).toBe(true);
            await vi.runAllTimersAsync();
            expect(jobs.map(j => j.text)).toEqual(['first', 'third']);
            const issue = { from: 0, to: 3, message: 'third' };
            jobs[1].done([issue]);
            await Promise.resolve();
            jobs[0].done([{ ...issue, message: 'first' }]);
            await Promise.resolve();
            expect(publish).toHaveBeenLastCalledWith([issue]);
            file.replace(0, 1, 'T');
            stop();
            await vi.runAllTimersAsync();
            expect(jobs).toHaveLength(2);
            expect(fail).not.toHaveBeenCalled();
        } finally { vi.useRealTimers(); }
    });

    it('rejects invalid ranges without moving the caret', async () => {
        vi.useFakeTimers();
        try {
            const file = createCodeDocument('one');
            const fail = vi.fn();
            const stop = watchCode(file, () => [{ from: 2, to: 40, message: 'bad' }], vi.fn(), fail);
            await vi.runAllTimersAsync();
            expect(fail).toHaveBeenCalledWith(expect.any(RangeError));
            expect(file.selection().head).toBe(0);
            stop();
        } finally { vi.useRealTimers(); }
    });

    it('keeps workers lazy, stops on cancellation and releases successful and failed tasks', async () => {
        const terminate = vi.fn(), postMessage = vi.fn();
        const worker = new EventTarget();
        const create = vi.fn(() => Object.assign(worker, { terminate, postMessage }));
        const analyze = codeWorker(create);
        expect(create).not.toHaveBeenCalled();
        const task = { text: 'text', version: 3 };
        const first = new AbortController();
        const request = analyze(task, first.signal);
        expect(postMessage).toHaveBeenCalledWith(task);
        first.abort();
        await expect(request).rejects.toMatchObject({ name: 'AbortError' });
        const next = analyze(task, new AbortController().signal);
        worker.dispatchEvent(new MessageEvent('message', { data: [] }));
        await expect(next).resolves.toEqual([]);
        const failed = analyze(task, new AbortController().signal);
        worker.dispatchEvent(new Event('error'));
        await expect(failed).rejects.toThrow();
        expect(terminate).toHaveBeenCalledTimes(3);
    });
});
