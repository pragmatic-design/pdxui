import { effect, untracked } from '@pdxui/core';
import type { CodeDocument, CodeSelection } from './document';
import type { colorCode } from './color';
import { codeWindow, inputEdit, type CodeWindow } from './window';

export interface CodeInput {
    focus(): void;
    dispose(): void;
}

/** The scroll box spans the file. Only a moving band of complete lines enters
 * the native editor. Keep the same element across edits and IME updates. */
export function attachCodeInput(port: HTMLElement, doc: CodeDocument, input: HTMLTextAreaElement, language = 'text', color?: typeof colorCode): CodeInput {
    const win = port.ownerDocument.defaultView!;
    const events = new AbortController();
    const listen = { signal: events.signal };
    const sheet = input.closest<HTMLElement>('.pdx-code-band')!;
    const paint = !color ? null : sheet.querySelector<HTMLElement>('.pdx-ce-paint');
    function syncPaint() {
        if (paint) {
            paint.scrollLeft = input.scrollLeft;
            paint.scrollTop = input.scrollTop;
        }
    }
    if (paint) input.addEventListener('scroll', syncPaint, listen);
    const gutter = sheet.querySelector<HTMLElement>('[data-part=gutter]')!;
    const spacer = sheet.parentElement!;
    let step = 0, rows = 0;
    let band: CodeWindow | undefined;
    let rendered = '';
    let composing = false;
    let painting = false;
    let pointer = false;

    function align({ anchor, head }: CodeSelection) {
        if (!band || composing) return;
        const clip = (at: number) => Math.min(rendered.length, Math.max(0, at - band!.from));
        const start = clip(Math.min(anchor, head)), end = clip(Math.max(anchor, head));
        const direction = anchor > head ? 'backward' : 'forward';
        if (input.selectionStart !== start || input.selectionEnd !== end ||
            (start !== end && input.selectionDirection !== direction)) input.setSelectionRange(start, end, direction);
    }

    function draw(reveal: boolean) {
        if (!step || !rows || composing || painting) return;
        painting = true;
        try {
            const total = doc.lineCount.peek();
            const selected = doc.selection.peek();
            const height = total * step;
            spacer.style.height = height + 'px';
            if (reveal) {
                const y = (doc.position(selected.head).line - 1) * step;
                if (y < port.scrollTop || y + step > port.scrollTop + port.clientHeight) {
                    port.scrollTop = Math.max(0, y - step * Math.floor(rows / 2));
                }
            }
            const top = 1 + Math.floor(port.scrollTop / step);
            const next = codeWindow(doc, top, rows + 1, band);
            if (next !== band) {
                if (next.first !== band?.first || next.last !== band.last) {
                    const lines = next.last - next.first + 1;
                    sheet.style.top = (next.first - 1) * step + 'px';
                    sheet.style.height = lines === total ? '100%' : lines * step + 'px';
                    gutter.textContent = Array.from({ length: lines }, (_, i) => String(i + next.first)).join('\n');
                }
                band = next;
                rendered = doc.slice(next.from, next.to);
                if (input.value !== rendered) input.value = rendered;
                if (paint && color) {
                    color(paint, rendered, language);
                    paint.hidden = false;
                    syncPaint();
                }
            }
            align(selected);
        } finally { painting = false; }
    }

    function resize() {
        step = parseFloat(win.getComputedStyle(input).lineHeight);
        rows = Math.max(1, Math.floor(port.clientHeight / step));
        band = undefined;
        draw(false);
    }
    const observer = new win.ResizeObserver(resize);
    observer.observe(port);
    resize();
    const stop = effect(() => {
        doc.version();
        doc.selection();
        untracked(() => draw(!pointer));
    });
    port.addEventListener('scroll', () => draw(false), { ...listen, passive: true });

    function selected() {
        const { anchor, head } = doc.selection.peek();
        return [Math.min(anchor, head), Math.max(anchor, head)] as const;
    }
    function syncSelection(force = false) {
        if (!band || composing || painting || input.value !== rendered) return;
        const [low, high] = selected();
        const from = band.from + input.selectionStart, to = band.from + input.selectionEnd;
        // A programmatic, clipped DOM selection can emit select asynchronously.
        if (!force && Math.max(band.from, Math.min(band.to, low)) === from &&
            Math.max(band.from, Math.min(band.to, high)) === to) return;
        if (input.selectionDirection === 'backward') doc.select(to, from);
        else doc.select(from, to);
    }
    input.addEventListener('pointerdown', () => { pointer = true; }, listen);
    function finishPointer() {
        if (!pointer) return;
        syncSelection(true);
        pointer = false;
    }
    win.addEventListener('pointerup', finishPointer, listen);
    win.addEventListener('pointercancel', finishPointer, listen);
    win.addEventListener('blur', () => { pointer = false; }, listen);
    input.addEventListener('select', () => syncSelection(), listen);
    input.addEventListener('keyup', () => syncSelection(), listen);
    input.addEventListener('click', () => syncSelection(true), listen);

    function commit(typing: boolean) {
        if (!band || composing || input.value === rendered) return;
        if (input.readOnly || band.version !== doc.version.peek()) {
            input.value = rendered;
            draw(true);
            return;
        }
        const next = input.value;
        const { from, to, insert } = inputEdit(rendered, next, input.selectionEnd);
        const base = band.from;
        const anchor = base + input.selectionStart, head = base + input.selectionEnd;
        const caret = base + from + insert.length;
        const selection = anchor === caret && head === caret ? undefined :
            input.selectionDirection === 'backward' ? { anchor: head, head: anchor } : { anchor, head };
        doc.replace(base + from, base + to, insert, { typing, selection });
    }
    input.addEventListener('compositionstart', () => { composing = true; if (paint) paint.hidden = true; }, listen);
    input.addEventListener('compositionend', () => {
        composing = false;
        commit(false);
        draw(true);
        if (paint) paint.hidden = false;
    }, listen);
    input.addEventListener('input', e => commit((e as InputEvent).inputType === 'insertText'), listen);

    function restore(redo: boolean) {
        if (!input.readOnly) {
            if (redo) doc.redo();
            else doc.undo();
        }
    }
    input.addEventListener('beforeinput', e => {
        if (composing || !band) return;
        if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
            e.preventDefault();
            restore(e.inputType === 'historyRedo');
            return;
        }
        syncSelection();
        const [from, to] = selected();
        if (from >= band.from && to <= band.to || input.readOnly) return;
        // Select-all or a caret scrolled out of view. Editing must target the
        // document selection, never just the part clipped into the textarea.
        if (e.inputType === 'insertText' || e.inputType === 'insertLineBreak' || e.inputType.startsWith('delete')) {
            e.preventDefault();
            if (from !== to || !e.inputType.startsWith('delete')) {
                doc.replace(from, to, e.inputType === 'insertLineBreak' ? '\n' : e.data ?? '');
            } else draw(true);
        }
    }, listen);

    function copy(e: ClipboardEvent) {
        const [from, to] = selected();
        if (!e.clipboardData || from === to || !band || from >= band.from && to <= band.to) return;
        e.preventDefault();
        e.clipboardData.setData('text/plain', doc.slice(from, to));
        if (e.type === 'cut' && !input.readOnly) doc.replace(from, to, '');
    }
    input.addEventListener('copy', copy, listen);
    input.addEventListener('cut', copy, listen);
    input.addEventListener('paste', e => {
        if (!e.clipboardData || input.readOnly || composing) return;
        syncSelection();
        e.preventDefault();
        const [from, to] = selected();
        doc.replace(from, to, e.clipboardData.getData('text/plain'));
    }, listen);

    input.addEventListener('keydown', e => {
        if (composing || e.isComposing || e.altKey || !band) return;
        const mod = e.metaKey || e.ctrlKey;
        const key = e.key.toLowerCase();
        if (mod && (key === 'z' || key === 'y')) {
            e.preventDefault();
            restore(key === 'y' || e.shiftKey);
            return;
        }
        if (mod && key === 'a') {
            e.preventDefault();
            doc.select(0, doc.length.peek());
            return;
        }
        const { anchor, head } = doc.selection.peek();
        if (mod && (key === 'home' || key === 'end')) {
            e.preventDefault();
            const at = key === 'home' ? 0 : doc.length.peek();
            doc.select(e.shiftKey ? anchor : at, at);
            draw(true);
            // setSelectionRange does not reveal the caret when we handle Home ourselves.
            if (key === 'home') input.scrollLeft = 0;
            return;
        }
        if (key === 'pageup' || key === 'pagedown') {
            e.preventDefault();
            const { line, column } = doc.position(head);
            const at = doc.offset(Math.max(1, Math.min(doc.lineCount.peek(), line + (key === 'pageup' ? -rows : rows))), column);
            doc.select(e.shiftKey ? anchor : at, at);
            return;
        }
        if (head < band.from || head > band.to) draw(true);
    }, listen);

    return {
        focus() { input.focus({ preventScroll: true }); draw(true); },
        dispose() {
            stop();
            observer.disconnect();
            events.abort();
            if (paint) { paint.hidden = true; paint.replaceChildren(); }
        },
    };
}
