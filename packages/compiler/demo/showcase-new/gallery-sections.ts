/** Both catalogues use the demo's identity, independent of its position on the page. */
export function gallerySections(page: Element, prefix = '') {
    const seen = new Set<string>();
    const hosts = new Set<Element>();
    const headings = page.querySelectorAll<HTMLElement>('section > h2, .demo-section > section > h3:first-child, app-playground-panel h2, [data-example-key]');
    return Array.from(headings, (heading, index) => {
        const text = heading.dataset.exampleTitle || heading.textContent?.trim() || '';
        const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const panel = heading.closest('#playground');
        const section = heading.parentElement;
        const demo = heading.closest('.demo-section');
        const key = heading.dataset.exampleKey || section?.id || demo?.localName.replace('app-demo-', '') || slug;
        const base = prefix + (panel ? 'playground' : 'sec-' + key);
        let id = base;
        for (let n = 2; seen.has(id); n++) id = base + '-' + n;
        seen.add(id);
        // Keep authored section IDs intact. The playground already has a target.
        // A demo can replace its internal heading on hydration. Its host survives.
        const host = demo && !hosts.has(demo) ? demo : null;
        if (host) hosts.add(host);
        const target = panel && !prefix ? panel : host ?? heading;
        if (target.id !== id) target.id = id;
        return { id, text, target, legacy: 'g' + index + '-' + slug, previous: 'sec-' + slug };
    });
}

/** Match both current section IDs and links shared before galleries had stable IDs. */
export function sectionTarget(items: ReturnType<typeof gallerySections>, hash: string) {
    if (!hash) return;
    // Older galleries numbered only examples, before the inline playground existed.
    const original = /^g(\d+)-(.+)$/.exec(hash);
    const example = original && items.filter(item => !item.target.closest('#playground'))[Number(original[1])];
    const match = items.find(item => item.id === hash)
        ?? items.find(item => item.legacy === hash || item.previous === hash)
        ?? (example && example.previous === 'sec-' + original[2] ? example : undefined);
    return match?.target;
}

/** A cold route may finish after the browser has tried to find the fragment. */
export function revealSection(items: ReturnType<typeof gallerySections>, hash = location.hash.slice(1)) {
    const target = sectionTarget(items, hash);
    if (!target) return false;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    return true;
}

/** Observe the outlet's direct children only. A grid changing its rows must not rebuild the index. */
export function watchGallery(outlet: Element, render?: (items: ReturnType<typeof gallerySections>) => void) {
    let frame = 0;
    let current: Element | null = null;
    let initialHash = '';
    const pending = new MutationObserver(schedule);
    function schedule() {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            pending.disconnect();
            const page = outlet.querySelector('.page, .demo');
            const items = page ? gallerySections(page) : [];
            if (!page && outlet.firstElementChild) pending.observe(outlet, { childList: true, subtree: true });
            // A viewport-deferred example has an anchor even before it loads.
            for (const { target } of items) {
                if (target.hasAttribute('data-example-key') && target.parentElement) {
                    pending.observe(target.parentElement, { childList: true });
                }
            }
            render?.(items);
            if (page !== current) {
                current = page;
                initialHash = location.hash.slice(1);
            }
            // Native anchor clicks handle later navigation. Deferred sections
            // may rebuild this index after the reader has scrolled past it.
            if (initialHash && (initialHash !== location.hash.slice(1) || revealSection(items, initialHash))) initialHash = '';
        });
    }
    const observer = new MutationObserver(schedule);
    observer.observe(outlet, { childList: true });
    schedule();
    return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        pending.disconnect();
    };
}
