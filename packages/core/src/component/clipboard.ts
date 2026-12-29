// Clipboard API — signal-based copy/paste/cut with state tracking.
// Used by: DataGrid, RichText, CodeEditor, Form, Tree.

import { signal } from '../reactivity/signal';
import type { ReadonlySignal } from '../utils/types';

// ─── Types ─────────────────────────────────────────────────────

export interface ClipboardOptions {
    /** Called after a successful copy. */
    onCopy?: (text: string) => void;
    /** Called after a successful paste. */
    onPaste?: (text: string) => void;
    /** Called on error. */
    onError?: (error: Error) => void;
}

export interface ClipboardReturn {
    /** Last copied text (reactive). */
    copiedText: ReadonlySignal<string>;
    /** Whether a clipboard operation is in progress (reactive). */
    isPending: ReadonlySignal<boolean>;
    /**
     * Copy text to the clipboard. With `html`, both flavours are written in one item, so a
     * spreadsheet or a mail editor pastes the HTML and a plain text field the text; where the browser
     * has no `ClipboardItem`, the text alone.
     */
    copy(text: string, html?: string): Promise<void>;
    /** Read text from clipboard. Requires focus + permission. */
    paste(): Promise<string>;
    /** Clear the source only after this copy succeeds. */
    cut(text: string, onClear: () => void): Promise<void>;
    /** Whether the Clipboard API is available. */
    isSupported: boolean;
}

/**
 * Write plain text and, where supported, an HTML representation in one clipboard item.
 * Rejects if access is unavailable or denied. Use useClipboard for reactive feedback.
 */
export async function writeClipboard(text: string, html?: string): Promise<void> {
    const clipboard = typeof navigator !== 'undefined' && navigator.clipboard;
    if (!clipboard) throw new Error('Clipboard unavailable');
    if (html !== undefined && typeof ClipboardItem !== 'undefined' && clipboard.write) {
        await clipboard.write([new ClipboardItem({
            'text/plain': new Blob([text], { type: 'text/plain' }),
            'text/html': new Blob([html], { type: 'text/html' }),
        })]);
    } else {
        await clipboard.writeText(text);
    }
}

// ─── useClipboard ─────────────────────────────────────────────

/**
 * Copy, cut and paste through the async Clipboard API, with a `copied` signal for the "Copied!"
 * feedback.
 *
 * Check `isSupported` before offering the affordance: the API needs a secure context, and `paste()`
 * additionally needs focus and the user's permission — a paste button that silently does nothing on
 * http:// is worse than no button.
 */
export function useClipboard(options?: ClipboardOptions): ClipboardReturn {
    const _copiedText = signal('');
    const _isPending = signal(false);

    const supported = typeof navigator !== 'undefined' && !!navigator.clipboard;
    let pending = 0;

    async function write(text: string, html?: string): Promise<boolean> {
        pending++;
        _isPending.set(true);
        try {
            await writeClipboard(text, html);
            _copiedText.set(text);
            options?.onCopy?.(text);
            return true;
        } catch (e) {
            options?.onError?.(e instanceof Error ? e : new Error(String(e)));
            return false;
        } finally {
            _isPending.set(--pending > 0);
        }
    }

    async function copy(text: string, html?: string): Promise<void> {
        await write(text, html);
    }

    async function paste(): Promise<string> {
        pending++;
        _isPending.set(true);
        try {
            if (!supported) throw new Error('Clipboard unavailable');
            const text = await navigator.clipboard.readText();
            options?.onPaste?.(text);
            return text;
        } catch (e) {
            options?.onError?.(e instanceof Error ? e : new Error(String(e)));
            return '';
        } finally {
            _isPending.set(--pending > 0);
        }
    }

    async function cut(text: string, onClear: () => void): Promise<void> {
        if (await write(text)) onClear();
    }

    return {
        copiedText: _copiedText as ReadonlySignal<string>,
        isPending: _isPending as ReadonlySignal<boolean>,
        copy,
        paste,
        cut,
        isSupported: supported,
    };
}
