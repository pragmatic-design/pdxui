/**
 * A three-page PDF written byte by byte, so the suites need neither a binary in the repository nor a
 * library to make one. Each page is different enough to tell apart:
 *
 * - page 1: A4 portrait (595 × 842 pt), the text "First page";
 * - page 2: Letter landscape (792 × 612 pt), a black square 200 pt wide at (100, 100) and the text
 *   "Second page" — the square is what a test looks for in the drawn pixels;
 * - page 3: A4 with `/Rotate 90`, so 842 × 595 pt as a reader sees it, and the text
 *   "The word zephyr is only here".
 *
 * And an outline (`OUTLINE`): an entry per page, one with an entry under it, and one that is a web link
 * rather than a page of the document.
 */
export const OUTLINE = [
    { title: 'Introduction', page: 1, children: [] },
    { title: 'Figures', page: 2, children: [{ title: 'The square', page: 2, children: [] }] },
    { title: 'Appendix', page: 3, children: [] },
    { title: 'Website', page: null, children: [] },
] as const;
export const PAGES = [
    { width: 595, height: 842, rotate: 0, text: 'First page', content: '' },
    { width: 792, height: 612, rotate: 0, text: 'Second page', content: '0 0 0 rg 100 100 200 200 re f\n' },
    { width: 595, height: 842, rotate: 90, text: 'The word zephyr is only here', content: '' },
] as const;

export function threePagesPdf(): Uint8Array {
    const objects: string[] = [];
    // 1: catalog, 2: page tree, 3: the font; then a page and its content stream per page.
    // After the pages: the outline's seven objects (its root, five entries, the name tree).
    const outlines = 4 + PAGES.length * 2;
    const names = outlines + 6;
    objects[1] = `<< /Type /Catalog /Pages 2 0 R /Outlines ${outlines} 0 R /Names ${names} 0 R >>`;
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

    // The outline: its root, then the four entries at the top, then the one under "Figures". A page's
    // entry goes to it by an explicit destination, the first page's by a named one (the two forms a
    // reader meets), the last entry is a URI action.
    const pageRef = (n: number) => `${4 + (n - 1) * 2} 0 R`;
    const [intro, figures, appendix, website, square] = [1, 2, 3, 4, 5].map((i) => outlines + i);
    objects[outlines] = `<< /Type /Outlines /First ${intro} 0 R /Last ${website} 0 R /Count 5 >>`;
    objects[intro] = `<< /Title (Introduction) /Parent ${outlines} 0 R /Next ${figures} 0 R /Dest (intro) >>`;
    objects[figures] = `<< /Title (Figures) /Parent ${outlines} 0 R /Prev ${intro} 0 R /Next ${appendix} 0 R`
        + ` /First ${square} 0 R /Last ${square} 0 R /Count 1 /Dest [${pageRef(2)} /Fit] >>`;
    objects[appendix] = `<< /Title (Appendix) /Parent ${outlines} 0 R /Prev ${figures} 0 R /Next ${website} 0 R /Dest [${pageRef(3)} /XYZ 0 500 null] >>`;
    objects[website] = `<< /Title (Website) /Parent ${outlines} 0 R /Prev ${appendix} 0 R /A << /S /URI /URI (https://example.com/) >> >>`;
    objects[square] = `<< /Title (The square) /Parent ${figures} 0 R /Dest [${pageRef(2)} /XYZ 100 300 null] >>`;
    objects[names] = `<< /Dests << /Names [(intro) [${pageRef(1)} /Fit]] >> >>`;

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
