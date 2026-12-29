// Which digit the caret is on, as a place value — and where that digit is once the number has been
// reformatted.
//
// The rule is OpenSCAD's editor, an implementation with readable source: the
// digit BEFORE the caret, the ones with the caret at the end. `12|3` steps the tens, `1.2|5` the
// tenths. A group separator or a sign is not a digit: `1,|234` steps the thousands. With nothing
// before the caret, the first digit.
//
// One exception, and it departs from OpenSCAD: a caret RIGHT AFTER the decimal point steps the first
// decimal — `1.|25` steps 0.1, not the ones. locale-resolver.test.ts pins it, and a caret against
// the point reads as entering the decimals.
//
// After the step the caret goes back AFTER THE DIGIT OF THE SAME PLACE, not to the same offset: the
// offset is another digit once the number grows (99 → 109) or gains a group separator (999 → 1,099).

import type { NumberInputFormat } from '@pdxui/core';

/** The caret indexes UTF-16 code units, even for digits outside the BMP. */
function digitPlaces(text: string, field: NumberInputFormat) {
    const out: { index: number; end: number; place: number }[] = [];
    let index = 0, whole = 0, fraction = false;
    for (const ch of text) {
        if (ch === field.decimal) fraction = true;
        if (field.isDigit(ch)) {
            out.push({ index, end: index + ch.length, place: 1 });
            if (!fraction) whole++;
        }
        index += ch.length;
    }
    for (let i = 0; i < out.length; i++) out[i].place = Math.pow(10, whole - i - 1);
    return out;
}

/** The place value of the digit before `caret` in `text`; 1 when the text holds no digit. */
export function placeBeforeCaret(text: string, caret: number, field: NumberInputFormat): number {
    const digits = digitPlaces(text, field);
    if (digits.length === 0) return 1;
    // Against the decimal point: the first decimal (see the note at the top).
    if (caret > 0 && text[caret - 1] === field.decimal) {
        const firstDecimal = digits.find((d) => d.index >= caret);
        if (firstDecimal) return firstDecimal.place;
    }
    let found = digits[0];
    for (const d of digits) if (d.index < caret) found = d;
    return found.place;
}

/**
 * Where the caret goes in `text` so it sits after the digit of `place`: right after it. When the
 * number no longer has that place (it shrank), after the digit of the nearest place it does have.
 */
export function caretAfterPlace(text: string, place: number, field: NumberInputFormat): number {
    const digits = digitPlaces(text, field);
    if (digits.length === 0) return text.length;
    let best = digits[0];
    for (const d of digits) {
        if (Math.abs(Math.log10(d.place) - Math.log10(place)) < Math.abs(Math.log10(best.place) - Math.log10(place))) best = d;
    }
    return best.end;
}
