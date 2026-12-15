/**
 * The buttons a gallery shows that have no accessible name: axe's `button-name`, without axe.
 *
 * An icon-only button with neither text nor a label is announced as "button" and nothing else
 * (#1944). The name is looked for where the accessible-name computation finds it for a button:
 * `aria-labelledby`, `aria-label`, its text (an `aria-hidden` part does not count), the `alt` or
 * label of an image inside it, and `title` last. A button that is not rendered, or that sits under
 * `aria-hidden` or `inert`, is out of the accessibility tree and is not counted.
 *
 * Runs in the page (`locator.evaluateAll(namelessButtons)`), so it is self-contained.
 */
export function namelessButtons(buttons: Element[]): string[] {
    const textOf = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
        if (!(node instanceof Element)) return '';
        if (node.getAttribute('aria-hidden') === 'true') return '';
        const label = node.getAttribute('aria-label');
        // A part's own label is its contribution to the name (the computation's step 2C, recursing).
        if (label?.trim()) return label;
        if (node instanceof HTMLImageElement) return node.alt;
        if (node.tagName.toLowerCase() === 'svg') return node.querySelector('title')?.textContent ?? '';
        return Array.from(node.childNodes, textOf).join('');
    };
    const out: string[] = [];
    for (const button of buttons) {
        const el = button as HTMLElement;
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        if (el.closest('[aria-hidden="true"], [inert]')) continue;
        const labelledBy = (el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
            .map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
        const name = labelledBy.trim() || el.getAttribute('aria-label')?.trim()
            || textOf(el).trim() || el.getAttribute('title')?.trim() || '';
        if (name) continue;
        const section = el.closest('section')?.querySelector('h2, h3')?.textContent?.trim() ?? '(no section)';
        out.push(`${section}: <button class="${el.className}">`);
    }
    return out;
}
