/**
 * The demo's document, a four-page service agreement written byte by byte, so the showcase needs no
 * binary file. Helvetica and Helvetica-Bold, which every PDF reader has; one page is landscape, to
 * show that pages keep their own size.
 */
const PAGES: Array<{ landscape?: boolean; title: string; lines: string[] }> = [
    { title: 'Service agreement', lines: ['Between Northwind Logistics and Contoso Analytics.', '', '1. Scope', 'Contoso provides the reporting platform described in Annex A,', 'hosted in the European Union, with the support set out below.', '', '2. Term', 'Twelve months from the date of signature, renewed for a further', 'twelve unless either party gives notice sixty days before.'] },
    { title: '3. Fees and payment', lines: ['The yearly fee is EUR 48,000, invoiced quarterly in advance.', 'Invoices are payable within thirty days of their date.', '', '4. Service levels', 'Availability of 99.9% a month, measured as in Annex B.', 'A missed month credits 5% of that quarter\'s fee.'] },
    { landscape: true, title: 'Annex A - Delivery plan', lines: ['Week 1-2    Workshops and data mapping', 'Week 3-6    Platform set-up and first dashboards', 'Week 7-8    Acceptance tests with the operations team', 'Week 9      Go-live and handover to support'] },
    { title: '5. Signatures', lines: ['Signed for Northwind Logistics', '', 'Name ______________________   Date ____________', '', '', 'Signed for Contoso Analytics', '', 'Name ______________________   Date ____________'] },
];

/** Its outline, the bookmarks the viewer's side panel lists: a page each, the first with two under it. */
interface Entry { title: string; page: number; children?: Entry[] }
const OUTLINE: Entry[] = [
    { title: 'Service agreement', page: 1, children: [{ title: '1. Scope', page: 1 }, { title: '2. Term', page: 1 }] },
    { title: '3. Fees and payment', page: 2 },
    { title: '4. Service levels', page: 2 },
    { title: 'Annex A - Delivery plan', page: 3 },
    { title: '5. Signatures', page: 4 },
];

/** PDF string literal: the three characters a literal escapes. */
const literal = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

/** Writes the outline from object `root` on: its root, then each entry, siblings linked both ways. */
function writeOutline(objects: string[], root: number, pageRef: (n: number) => string): void {
    let next = root + 1;
    const place = (list: Entry[], parent: number): number[] => {
        const ids = list.map(() => next++);
        list.forEach((entry, i) => {
            const kids = entry.children ? place(entry.children, ids[i]) : [];
            let o = `<< /Title (${literal(entry.title)}) /Parent ${parent} 0 R /Dest [${pageRef(entry.page)} /Fit]`;
            if (i > 0) o += ` /Prev ${ids[i - 1]} 0 R`;
            if (i < ids.length - 1) o += ` /Next ${ids[i + 1]} 0 R`;
            if (kids.length) o += ` /First ${kids[0]} 0 R /Last ${kids[kids.length - 1]} 0 R /Count ${kids.length}`;
            objects[ids[i]] = `${o} >>`;
        });
        return ids;
    };
    const top = place(OUTLINE, root);
    objects[root] = `<< /Type /Outlines /First ${top[0]} 0 R /Last ${top[top.length - 1]} 0 R /Count ${top.length} >>`;
}

export function samplePdf(): Uint8Array {
    const objects: string[] = [];
    // The pages are objects 5 on, two each (the page, its content); the outline follows them.
    const outlines = 5 + PAGES.length * 2;
    objects[1] = `<< /Type /Catalog /Pages 2 0 R /Outlines ${outlines} 0 R >>`;
    objects[2] = `<< /Type /Pages /Kids [${PAGES.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${PAGES.length} >>`;
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    PAGES.forEach((p, i) => {
        const [w, h] = p.landscape ? [842, 595] : [595, 842];
        let stream = `0.15 0.32 0.85 rg 72 ${h - 80} ${w - 144} 3 re f\n0 0 0 rg BT /F2 22 Tf 72 ${h - 116} Td (${literal(p.title)}) Tj ET\n`;
        p.lines.forEach((line, n) => {
            if (line) stream += `BT /F1 12 Tf 72 ${h - 160 - n * 22} Td (${literal(line)}) Tj ET\n`;
        });
        stream += `BT /F1 9 Tf 72 40 Td (Page ${i + 1} of ${PAGES.length}) Tj ET\n`;
        const page = 5 + i * 2;
        objects[page] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}]`
            + ` /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${page + 1} 0 R >>`;
        objects[page + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
    });
    writeOutline(objects, outlines, (n) => `${5 + (n - 1) * 2} 0 R`);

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
