import { attachCopy } from '../copy';

// Use the same lazy .pdx module loading as the site galleries.
const [loadFlow] = Object.values(import.meta.glob('../../components/pdx-update-flow.pdx'));

// The generated page keeps its highlighted code and explanation even without JS.
// Load interactive examples only as the reader approaches them.
export function enhanceCodeBlocks(root: HTMLElement): (() => void) | undefined {
    root.querySelectorAll<HTMLElement>('pre:not([data-part])').forEach(attachCopy);
    const examples = root.querySelectorAll<HTMLElement>('[data-pdx-example], app-update-flow');
    if (!examples.length) return undefined;
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const host = entry.target as HTMLElement;
            observer.unobserve(host);
            void enhanceExample(host).catch(error => console.warn('Interactive example unavailable', error));
        }
    }, { rootMargin: '320px' });
    examples.forEach(example => observer.observe(example));
    return () => observer.disconnect();
}

async function enhanceExample(host: HTMLElement) {
    if (host.localName === 'app-update-flow') {
        await loadFlow();
        return;
    }
    const code = host.querySelector(':scope > pre > code');
    if (!code) return;
    await import('@pdxui/ui/code-viewer');
    if (!host.isConnected || !host.contains(code)) return;
    const viewer = Object.assign(document.createElement('pdx-code-viewer'), {
        value: code.textContent, language: 'pdx', label: host.dataset.pdxExample,
        searchable: true, wrap: host.clientWidth < 600,
    });
    host.replaceChildren(viewer);
}
