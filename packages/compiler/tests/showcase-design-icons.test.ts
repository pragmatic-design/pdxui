// The /design demos draw their icons from the icon set, never as emoji (#1943).
//
// The CSS-tier demos put emoji and dingbats in their icon slots: 🔔 📨 🎉 on the banners, 📋 📂 📄 🗑
// on the menus, 📨 on a toast, 🔍 on the empty state, ⚠ ℹ ✓ ✗ ✎ beside them. An emoji is drawn by the
// operating system's font, differently on each, and ignores the theme's colour, while the components
// draw the icon set. The CSS tier has no <pdx-icon>, so a demo writes the set's SVG inline.
//
// Matched in every /design page and its sections, character references decoded: no character an
// emoji font draws, and no icon slot (`pdx-*-icon`) holding a glyph instead of an <svg>.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const PAGES = join(__dirname, '..', 'demo', 'showcase-new', 'pages');

/** A shape drawn as a glyph on purpose, and why: not an icon of the set. */
const SHAPES: Record<string, string> = {
    '●': 'the status dot of a chip, a filled circle in the chip\'s colour',
};

/** Every `.pdx` of the /design pages: the pages themselves and their sections. */
function designFiles(): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
            const full = join(dir, name);
            if (statSync(full).isDirectory()) walk(full);
            else if (name.endsWith('.pdx')) out.push(full);
        }
    };
    for (const name of readdirSync(PAGES)) if (name.startsWith('design-') && name.endsWith('.pdx')) out.push(join(PAGES, name));
    for (const name of readdirSync(join(PAGES, 'sections'))) if (name.startsWith('design-')) walk(join(PAGES, 'sections', name));
    return out;
}

/** The text with its numeric character references decoded, as the browser reads it. */
function decoded(text: string): string {
    // Match: a hex reference `&#x1F514;`, then a decimal one `&#128276;`. Groups: [1]=the code point
    return text
        .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)));
}

// Match: an icon slot, `class="pdx-…-icon"` (alone or among other classes), and what it holds up to
// its closing tag. Groups: [1]=the content
const ICON_SLOT = /class="[^"]*\bpdx-[a-z-]*icon\b[^"]*"[^>]*>([\s\S]*?)<\/(?:span|div)>/g;

describe('the /design demos draw icons from the set, not emoji (#1943)', () => {
    const files = designFiles();

    it('the premise: the /design pages and their sections are read', () => {
        expect(files.length).toBeGreaterThan(100);
    });

    it('no demo holds a character an emoji font draws', () => {
        const found: string[] = [];
        for (const file of files) {
            const text = decoded(readFileSync(file, 'utf8'));
            for (const m of text.matchAll(/\p{Emoji_Presentation}/gu)) found.push(`${relative(PAGES, file)}: ${m[0]}`);
        }
        expect(found).toEqual([]);
    });

    it('every icon slot holds an <svg>, not a glyph', () => {
        const found: string[] = [];
        for (const file of files) {
            const text = decoded(readFileSync(file, 'utf8'));
            for (const m of text.matchAll(ICON_SLOT)) {
                const content = m[1].trim();
                if (content === '' || content.startsWith('<svg') || content in SHAPES) continue;
                found.push(`${relative(PAGES, file)}: ${content.slice(0, 20)}`);
            }
        }
        expect(found).toEqual([]);
    });
});
