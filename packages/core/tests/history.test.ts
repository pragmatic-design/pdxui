import { describe, it, expect } from 'vitest';
import { createHistory, effect, signal } from '../src/index';

/** A value and the entries that move it, as a caller of the history writes them. */
function counter() {
    const log: number[] = [];
    let value = 0;
    function set(next: number, history: ReturnType<typeof createHistory>) {
        const before = value;
        value = next;
        log.push(next);
        history.push({ undo: () => { value = before; }, redo: () => { value = next; } });
    }
    return { get value() { return value; }, set, log };
}

describe('createHistory', () => {
    it('undoes and redoes the entries pushed, last first', () => {
        const h = createHistory();
        const c = counter();
        c.set(1, h);
        c.set(2, h);
        c.set(3, h);

        expect(h.undo()).toBe(true);
        expect(c.value).toBe(2);
        expect(h.undo()).toBe(true);
        expect(c.value).toBe(1);
        expect(h.redo()).toBe(true);
        expect(c.value).toBe(2);
    });

    it('reports nothing to do at either end, and changes nothing there', () => {
        const h = createHistory();
        expect(h.undo()).toBe(false);
        expect(h.redo()).toBe(false);
        const c = counter();
        c.set(1, h);
        expect(h.redo()).toBe(false);
        expect(c.value).toBe(1);
    });

    it('a new push after an undo drops what could have been redone', () => {
        const h = createHistory();
        const c = counter();
        c.set(1, h);
        c.set(2, h);
        h.undo();
        expect(h.canRedo()).toBe(true);
        c.set(5, h);
        expect(h.canRedo()).toBe(false);
        expect(h.redo()).toBe(false);
        h.undo();
        expect(c.value).toBe(1);
    });

    it('canUndo and canRedo are signals an effect follows', () => {
        const h = createHistory();
        const seen: string[] = [];
        const stop = effect(() => { seen.push(`${h.canUndo()}/${h.canRedo()}`); });
        const c = counter();
        c.set(1, h);
        h.undo();
        h.redo();
        stop();
        expect(seen).toEqual(['false/false', 'true/false', 'false/true', 'true/false']);
    });

    it('keeps at most `limit` entries and drops the oldest', () => {
        const h = createHistory({ limit: 2 });
        const c = counter();
        c.set(1, h);
        c.set(2, h);
        c.set(3, h);
        expect(h.undo()).toBe(true);
        expect(h.undo()).toBe(true);
        expect(h.undo()).toBe(false);
        expect(c.value).toBe(1);
    });

    it('transact makes the pushes inside it one entry, undone in reverse order', () => {
        const h = createHistory();
        const order: string[] = [];
        h.transact(() => {
            h.push({ undo: () => order.push('undo a'), redo: () => order.push('redo a') });
            h.push({ undo: () => order.push('undo b'), redo: () => order.push('redo b') });
        }, 'paste');
        expect(h.size()).toBe(1);
        expect(h.undoLabel()).toBe('paste');
        h.undo();
        h.redo();
        expect(order).toEqual(['undo b', 'undo a', 'redo a', 'redo b']);
    });

    it('a transaction inside a transaction is part of the outer one', () => {
        const h = createHistory();
        h.transact(() => {
            h.push({ undo() {}, redo() {} });
            h.transact(() => { h.push({ undo() {}, redo() {} }); });
        });
        expect(h.size()).toBe(1);
    });

    it('a transaction with no push records nothing, and returns what its function returns', () => {
        const h = createHistory();
        expect(h.transact(() => 7)).toBe(7);
        expect(h.canUndo()).toBe(false);
    });

    it('a push made while an entry is undone or redone is not recorded', () => {
        // An entry's undo usually goes through the same API that records: a data source's update.
        const h = createHistory();
        let value = 0;
        const set = (next: number) => {
            const before = value;
            value = next;
            h.push({ undo: () => set(before), redo: () => set(next) });
        };
        set(1);
        set(2);
        h.undo();
        expect(value).toBe(1);
        // Recorded, the undo's own set() would be a second step and would empty the redo stack.
        expect(h.size()).toBe(1);
        expect(h.canRedo()).toBe(true);
        h.redo();
        expect(value).toBe(2);
        h.undo();
        h.undo();
        expect(value).toBe(0);
    });

    it('a throwing operation stays on its original stack and is retryable', () => {
        const h = createHistory();
        let blocked = true;
        const run = () => { if (blocked) throw new Error('conflict'); };
        h.push({ label: 'Move', undo: run, redo: run });
        expect(() => h.undo()).toThrow('conflict');
        expect(h.undoLabel()).toBe('Move');
        blocked = false;
        expect(h.undo()).toBe(true);
        blocked = true;
        expect(() => h.redo()).toThrow('conflict');
        expect(h.redoLabel()).toBe('Move');
        blocked = false;
        expect(h.redo()).toBe(true);
    });

    it('does not consume another entry from inside an undo callback', () => {
        const h = createHistory();
        h.push({ label: 'First', undo() {}, redo() {} });
        h.push({ label: 'Second', undo() { expect(h.undo()).toBe(false); }, redo() {} });
        h.undo();
        expect(h.undoLabel()).toBe('First');
        expect(h.redoLabel()).toBe('Second');
    });

    it('publishes the finished edit together with its undo state, once per operation', () => {
        const h = createHistory();
        const value = signal(0);
        const seen: string[] = [];
        const stop = effect(() => { seen.push(value() + '/' + h.size()); });
        const result = h.transact(() => {
            for (let i = 1; i <= 50; i++) {
                value.set(i);
                h.push({ undo: () => value.set(i - 1), redo: () => value.set(i) });
            }
            return value();
        }, 'Fill');
        expect(result).toBe(50);
        h.undo();
        h.redo();
        stop();
        expect(seen).toEqual(['0/0', '50/1', '0/0', '50/1']);
    });

    it('clear empties both stacks', () => {
        const h = createHistory();
        const c = counter();
        c.set(1, h);
        c.set(2, h);
        h.undo();
        h.clear();
        expect(h.canUndo()).toBe(false);
        expect(h.canRedo()).toBe(false);
    });
});
