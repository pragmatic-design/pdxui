/**
 * A three-page PDF written byte by byte, so the suites need neither a binary in the repository nor a
 * library to make one. Each page is different enough to tell apart:
 *
 * - page 1: A4 portrait (595 × 842 pt), the text "First page";
 * - page 2: Letter landscape (792 × 612 pt), a black square 200 pt wide at (100, 100) and the text
 *   "Second page" — the square is what a test looks for in the drawn pixels;
 * - page 3: A4 with `/Rotate 90`, so 842 × 595 pt as a reader sees it, and the text
 *   "The word zephyr is only here".
 */
export const PAGES = [
    { width: 595, height: 842, rotate: 0, text: 'First page', content: '' },
    { width: 792, height: 612, rotate: 0, text: 'Second page', content: '0 0 0 rg 100 100 200 200 re f\n' },
    { width: 595, height: 842, rotate: 90, text: 'The word zephyr is only here', content: '' },
] as const;

export function threePagesPdf(): Uint8Array {
    const objects: string[] = [];
    // 1: catalog, 2: page tree, 3: the font; then a page and its content stream per page.
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    const kids = PAGES.map((_, i) => `${4 + i * 2} 0 R`).join(' ');
    objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${PAGES.length} >>`;
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    PAGES.forEach((p, i) => {
        const page = 4 + i * 2;
        const stream = `${p.content}BT /F1 24 Tf 72 ${p.height - 96} Td (${p.text}) Tj ET\n`;
        objects[page] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.width} ${p.height}] /Rotate ${p.rotate}`
            + ` /Resources << /Font << /F1 3 0 R >> >> /Contents ${page + 1} 0 R >>`;
        objects[page + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
    });

    // Every character is ASCII, so a string offset is a byte offset.
    let out = '%PDF-1.7\n';
    const offsets: number[] = [];
    for (let n = 1; n < objects.length; n++) {
        offsets[n] = out.length;
        out += `${n} 0 obj\n${objects[n]}\nendobj\n`;
    }
    const xref = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let n = 1; n < objects.length; n++) out += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new TextEncoder().encode(out);
}
