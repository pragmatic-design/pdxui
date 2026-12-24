import { it, expect, vi } from 'vitest';
import { appendInSlices } from '../src/renderer/list-slices';

it('disposes unplaced rows without inserting them on cancellation', async () => {
    const container = document.createElement('div');
    const end = document.createComment('end');
    container.append(end);
    const dispose = vi.fn();
    const rows: { nodes: Node[]; dispose(): void }[] = [];
    let cancelled!: () => void;
    const done = new Promise<void>(resolve => { cancelled = resolve; });
    const batch = appendInSlices(rows, 0, 100, i => {
        if (!i) queueMicrotask(() => { batch.abort(); cancelled(); });
        return { nodes: [document.createElement('div')], dispose };
    }, end, () => { throw new Error('unexpected completion'); });
    await done;
    expect(container.children).toHaveLength(0);
    expect(rows).toHaveLength(0);
    expect(dispose).toHaveBeenCalledTimes(100);
});
