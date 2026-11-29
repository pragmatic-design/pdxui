// The glyphs a control draws for an action: close, the chevrons, menu, more, check, the eye (#1507).
//
// They were text characters (× ✕ ‹ › ▲ ▼ ◉ ☰ ⋯ ✓), drawn by a fallback font whose size, weight and
// baseline changed with the operating system, two marks for one action (a dialog's ✕, a toast's ×),
// and nothing a theme could style. Each is the pragmatic icon of the same name, so it matches
// pdx-icon, without loading pdx-icon: a component that needs one glyph imports that glyph alone.
//
// A glyph is drawn at 1em in currentColor; `.pdx-glyph` (reset.css) gives its stroke
// `--pdx-glyph-stroke`. It is decorative — the control it sits in carries the name.
import x from '../icon/pragmatic/x';
import chevronLeft from '../icon/pragmatic/chevron-left';
import chevronRight from '../icon/pragmatic/chevron-right';
import chevronUp from '../icon/pragmatic/chevron-up';
import chevronDown from '../icon/pragmatic/chevron-down';
import menu from '../icon/pragmatic/menu';
import moreHorizontal from '../icon/pragmatic/more-horizontal';
import check from '../icon/pragmatic/check';
import eye from '../icon/pragmatic/eye';
import eyeOff from '../icon/pragmatic/eye-off';

/** The icon's SVG as a glyph: the class that sizes and strokes it, hidden from assistive technology. */
function decorate(svg: string): string {
    return svg.replace('<svg ', '<svg class="pdx-glyph" aria-hidden="true" focusable="false" ');
}

export const GLYPH_CLOSE = /*#__PURE__*/ decorate(x);
export const GLYPH_CHEVRON_LEFT = /*#__PURE__*/ decorate(chevronLeft);
export const GLYPH_CHEVRON_RIGHT = /*#__PURE__*/ decorate(chevronRight);
export const GLYPH_CHEVRON_UP = /*#__PURE__*/ decorate(chevronUp);
export const GLYPH_CHEVRON_DOWN = /*#__PURE__*/ decorate(chevronDown);
export const GLYPH_MENU = /*#__PURE__*/ decorate(menu);
export const GLYPH_MORE = /*#__PURE__*/ decorate(moreHorizontal);
export const GLYPH_CHECK = /*#__PURE__*/ decorate(check);
export const GLYPH_EYE = /*#__PURE__*/ decorate(eye);
export const GLYPH_EYE_OFF = /*#__PURE__*/ decorate(eyeOff);

/** A glyph's markup as an element, for code that builds its controls with the DOM. */
export function glyphElement(markup: string): Element {
    const t = document.createElement('template');
    t.innerHTML = markup;
    return t.content.firstElementChild!;
}
