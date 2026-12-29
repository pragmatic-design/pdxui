import type { BlockDocument } from './document';

// Physical and virtual keyboards must agree on when an edit belongs to the document.
export function createEditKey(document: () => BlockDocument, restore: () => void,
    slash: (el: HTMLTextAreaElement, index: number) => void) {
    return (e: KeyboardEvent | InputEvent, index: number, key: 'enter' | 'backspace' | '/') => {
        const current = document();
        const el = e.currentTarget as HTMLTextAreaElement;
        if (key === 'backspace') {
            if (el.selectionEnd || !current.join(index)) return;
        } else {
            const type = current.rows()[index].content().type;
            if (type === 'code' || type === 'image') return;
            if (key === '/') {
                if (el.value) return;
                e.preventDefault();
                slash(el, index);
                return;
            }
            current.split(index, el.selectionStart, el.selectionEnd);
        }
        e.preventDefault();
        restore();
    };
}
