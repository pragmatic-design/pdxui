/** One allocator per document. A literal "name-2" must also reserve its id. */
export function headingIds() {
    const used = new Set();
    return text => {
        const base = text.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-') || 'section';
        let id = base;
        for (let i = 2; used.has(id); i++) id = base + '-' + i;
        used.add(id);
        return id;
    };
}
