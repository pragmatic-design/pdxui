// Map HTML attribute names to DOM property names where they differ
export const ATTR_TO_PROP: Record<string, string> = {
    class: 'className',
    for: 'htmlFor',
    tabindex: 'tabIndex',
    readonly: 'readOnly',
    maxlength: 'maxLength',
    cellspacing: 'cellSpacing',
    cellpadding: 'cellPadding',
    rowspan: 'rowSpan',
    colspan: 'colSpan',
    usemap: 'useMap',
    frameborder: 'frameBorder',
    contenteditable: 'contentEditable',
    // The content properties. The parser lowers `:textContent` to `textcontent`, which no element has,
    // so the binding wrote an attribute of that name — and so did a hydrated .pdx, which binds here —
    // where the compiled render sets the element's content (#160; render-string.ts writes it too).
    textcontent: 'textContent',
    innertext: 'innerText',
    innerhtml: 'innerHTML',
};

// Only aliases shared by every HTML element apply to a custom element. The
// others belong to specific native elements (input.readOnly, label.htmlFor).
export const GLOBAL_ALIASES = new Set(['class', 'tabindex', 'contenteditable', 'textcontent', 'innertext', 'innerhtml']);
