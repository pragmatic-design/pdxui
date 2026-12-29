import { describe, expect, it } from 'vitest';
import { createWhiteboard } from '../../src/diagram/board';
import { boardFile, insertBoardFile } from '../../src/diagram/media';

describe('whiteboard attachments', () => {
    const at = { x: 15, y: 30 };
    const file = new File(['%PDF-1.7'], 'Report.pdf', { type: 'application/pdf' });

    it('applies the current byte and content rules again after a restore', async () => {
        const board = createWhiteboard();
        await insertBoardFile(board, file, at, { maxBytes: file.size });
        const item = createWhiteboard(board.save()).document().nodes[0];
        expect(await boardFile(item)?.text()).toBe('%PDF-1.7');
        expect(() => boardFile(item, { maxBytes: file.size - 1 })).toThrow('board.attachment.size');
        expect(() => boardFile(item, { accept: ['image/png'] })).toThrow('board.attachment.unsupported');
        expect(() => boardFile({ ...item, data: { board: 'attachment', src: 'https://example.org/a.pdf' } }))
            .toThrow('board.attachment.source');
        board.history.undo();
        expect(board.document().nodes).toHaveLength(0);
    });

    it('aborts while reading and rejects a mismatched file without mutating the board', async () => {
        const board = createWhiteboard();
        const abort = new AbortController();
        const pending = insertBoardFile(board, file, at, {}, abort.signal);
        abort.abort();
        await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        const invalid = new File(['not a PDF'], 'Report.pdf', { type: 'application/pdf' });
        await expect(insertBoardFile(board, invalid, at)).rejects.toThrow('board.attachment.format');
        expect(board.document().nodes).toHaveLength(0);
    });
});
