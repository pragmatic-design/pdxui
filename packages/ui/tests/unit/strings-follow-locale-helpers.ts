// What the two sweeps of #1756 share: the English the library registers, a language that changes
// every value, and what a piece of the page still shows in English.
import type { ComponentStrings } from '@pdxui/core';

/** The attributes a user reads or hears. */
const READ_ATTRIBUTES = /^(aria-label|aria-description|aria-roledescription|aria-placeholder|aria-valuetext|title|placeholder|alt)$/;

/**
 * The English a component may have left: every registered default a user could read as written.
 * Not a value with a placeholder (it is never shown as written), and not one without a letter.
 */
export function englishDefaults(defaults: Record<string, ComponentStrings>): Set<string> {
    const out = new Set<string>();
    for (const strings of Object.values(defaults)) {
        for (const value of Object.values(strings)) {
            if (value.includes('{') || !/[A-Za-z]{2}/.test(value)) continue;
            out.add(value.trim());
        }
    }
    return out;
}

/** Every string in `defaults`, wrapped: what a language that changed every value looks like. */
export function marked(defaults: Record<string, ComponentStrings>): Record<string, ComponentStrings> {
    return Object.fromEntries(Object.entries(defaults).map(([component, strings]) =>
        [component, Object.fromEntries(Object.entries(strings).map(([key, value]) => [key, `⟦${value}⟧`]))]));
}

/** What the element shows in English: text nodes and read attributes equal to a default. */
export function englishLeft(root: Element, english: Set<string>): string[] {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent?.trim() ?? '';
            if (english.has(text)) found.push(`text "${text}"`);
            continue;
        }
        for (const attr of Array.from((node as Element).attributes)) {
            if (READ_ATTRIBUTES.test(attr.name) && english.has(attr.value.trim())) found.push(`${attr.name}="${attr.value}"`);
        }
    }
    return found;
}

/** happy-dom has no 2D canvas: a context that draws nothing, as the chart's own tests stub it. Returns the undo. */
export function stubCanvas(): () => void {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: unknown };
    const original = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement) {
        const canvas = this;
        return new Proxy({}, {
            get: (_t, prop) => {
                if (prop === 'canvas') return canvas;
                if (prop === 'measureText') return (s: string) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
                if (prop === 'getLineDash') return () => [];
                if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: () => {} });
                return () => {};
            },
            set: () => true,
        });
    };
    return () => { proto.getContext = original; };
}
