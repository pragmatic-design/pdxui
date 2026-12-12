// pdx-image-editor's toolbar as one tab stop whose arrows move between its buttons (WAI-ARIA toolbar).
// Its buttons change with the tools, the history and the image, so the editor sets the group again
// whenever they do; it is set on the next frame, once the buttons are rendered.

import { focusGroup, type Dispose } from '@pdxui/core';

/** The roving focus over `bar`'s buttons, from the next frame; returns what removes it. */
export function toolbarFocus(bar: HTMLElement): Dispose {
    let stop: Dispose | null = null;
    const id = requestAnimationFrame(() => { stop = focusGroup(bar, { selector: 'button', orientation: 'horizontal' }); });
    return () => { cancelAnimationFrame(id); stop?.(); };
}
