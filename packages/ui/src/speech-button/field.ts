import { dispatchCommit } from '../shared/commit-change';

type Field = HTMLInputElement | HTMLTextAreaElement;

function editable(host: HTMLElement, id: string): Field | null {
    const root = host.getRootNode() as Document | ShadowRoot;
    const target = root.getElementById(id);
    const field = target?.matches('pdx-chat') ? target.querySelector('[data-part=composer] textarea')
        : target?.matches('pdx-input, pdx-textarea') ? target.querySelector('[data-part=input]') : target;
    if (!(field instanceof HTMLTextAreaElement ||
        (field instanceof HTMLInputElement && ['text', 'search', 'tel', 'url'].includes(field.type)))) return null;
    return field.readOnly || field.disabled || field.matches(':disabled') ? null : field;
}

/** Capture one selection. Never follow a recycled id or overwrite a concurrent edit. */
export function captureField(host: HTMLElement, id: string) {
    const field = editable(host, id);
    if (!field) return null;
    const { value, selectionStart: start, selectionEnd: end } = field;
    if (start === null || end === null) return null;
    let changed = false;
    const invalidate = () => { changed = true; };
    field.addEventListener('compositionstart', invalidate);
    field.addEventListener('input', invalidate);
    const valid = () => !changed && host.isConnected && field === editable(host, id) && field.value === value &&
        field.selectionStart === start && field.selectionEnd === end;
    const release = () => {
        field.removeEventListener('compositionstart', invalidate);
        field.removeEventListener('input', invalidate);
    };
    return {
        release,
        insert(text: string) {
            if (!valid()) return 'changed';
            const fits = () => field.maxLength < 0 || value.length - end + start + text.length <= field.maxLength;
            if (!fits()) return 'limit';
            const init = { data: text, inputType: 'insertText', bubbles: true, composed: true };
            if (!field.dispatchEvent(new InputEvent('beforeinput', { ...init, cancelable: true }))) return 'cancelled';
            if (!valid() || !fits()) return 'changed';
            release();
            const caret = start + text.length;
            field.value = value.slice(0, start) + text + value.slice(end);
            field.setSelectionRange(caret, caret);
            field.dispatchEvent(new InputEvent('input', init));
            dispatchCommit(field);
            field.focus({ preventScroll: true });
            return 'inserted';
        },
    };
}
