// The generated <pre> stays readable before hydration, without JS and on import failure.
// Only an opened disclosure pays for the viewer. The site and showcase share this listener.
export function watchSources(playground = false) {
    const pending = new WeakSet<HTMLDetailsElement>();
    let active = true;
    async function enhance(node: EventTarget | null) {
        if (!(node instanceof HTMLDetailsElement) || !node.open || !node.matches('details.source-block')
            || pending.has(node) || node.querySelector(':scope > pdx-code-viewer')) return;
        const blocks = Array.from(node.querySelectorAll<HTMLElement>(':scope > pre > code'));
        if (!blocks.length) return;
        pending.add(node);
        try {
            await import('@pdxui/ui/code-viewer');
            if (!active || !node.isConnected || !node.open) return;
            const title = node.querySelector('summary')?.textContent?.trim() || '';
            const files = blocks.map(code => {
                const name = code.dataset.file || (title.includes('.') ? title : 'Example.pdx');
                const extension = name.split('.').pop()?.toLowerCase();
                const language = extension === 'ts' ? 'typescript' : extension === 'js' ? 'javascript'
                    : extension && ['json', 'pdx', 'html', 'css'].includes(extension) ? extension : 'text';
                return { name, value: code.textContent || '', language };
            });
            const viewer = Object.assign(document.createElement('pdx-code-viewer'), { files, searchable: true });
            node.append(viewer);
            for (const el of node.querySelectorAll<HTMLElement>(':scope > pre, :scope > p')) el.hidden = true;
            if (playground && node.dataset.sample) {
                const link = document.createElement('a');
                link.href = '/playground?example=' + encodeURIComponent(node.dataset.sample);
                link.target = '_blank';
                link.rel = 'noopener';
                link.textContent = 'Open Playground ↗';
                const tip = document.createElement('p');
                tip.className = 'source-try';
                tip.append(link, ' Edit this example and see the result live.');
                node.append(tip);
            }
        } catch (error) {
            console.warn('Source viewer unavailable. Showing plain text.', error);
        } finally {
            pending.delete(node);
        }
    }
    const open = (event: Event) => { void enhance(event.target); };
    document.addEventListener('toggle', open, true);
    for (const detail of document.querySelectorAll('details.source-block[open]')) void enhance(detail);
    return () => {
        active = false;
        document.removeEventListener('toggle', open, true);
    };
}
