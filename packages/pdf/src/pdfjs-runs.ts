import type { PdfTextRun } from '@pdxui/ui/pdf-engine';

/** What this file reads of a pdf.js text item and its font's style: the shapes of `pdfjs-dist`. */
export interface PdfjsTextItem {
    str: string;
    transform: number[];
    width: number;
    height: number;
    fontName: string;
    hasEOL: boolean;
}
export interface PdfjsTextStyle {
    ascent: number;
    descent: number;
    vertical: boolean;
}

/** `a × b` for two PDF matrices `[a b c d e f]`, as pdf.js's `Util.transform`. */
function multiply(m1: readonly number[], m2: readonly number[]): number[] {
    return [
        m1[0] * m2[0] + m1[2] * m2[1],
        m1[1] * m2[0] + m1[3] * m2[1],
        m1[0] * m2[2] + m1[2] * m2[3],
        m1[1] * m2[2] + m1[3] * m2[3],
        m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
        m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
}

/**
 * A pdf.js text item as a run of the contract. `viewport` is the transform of the page's viewport at
 * scale 1 with the page's own rotation, which takes PDF user space (y up) to points from the
 * displayed page's top left (y down).
 *
 * The geometry is pdf.js's own text layer's (`text_layer.js`), so that a run sits where pdf.js would
 * put it: the font size is the length of the matrix's vertical axis, the angle its horizontal axis's
 * direction, and the box's top is the baseline raised by the font's ascent along the run's normal.
 */
export function pdfjsRun(item: PdfjsTextItem, style: PdfjsTextStyle | undefined, viewport: readonly number[]): PdfTextRun {
    const tx = multiply(viewport, item.transform);
    let angle = Math.atan2(tx[1], tx[0]);
    if (style?.vertical) angle += Math.PI / 2;
    const fontSize = Math.hypot(tx[2], tx[3]);
    // The ascent as a share of the size; pdf.js falls back to the descent, then to 0.8.
    const ascent = fontSize * (style?.ascent ? style.ascent : style?.descent ? 1 + style.descent : 0.8);
    const x = angle === 0 ? tx[4] : tx[4] + ascent * Math.sin(angle);
    const y = angle === 0 ? tx[5] - ascent : tx[5] - ascent * Math.cos(angle);
    return {
        text: item.str,
        x,
        y,
        width: style?.vertical ? item.height : item.width,
        fontSize,
        angle: (angle * 180) / Math.PI,
        endOfLine: item.hasEOL,
    };
}
