import type { Plugin } from 'vite';

export function outerSections(markup: string): Array<{ start: number; end: number }>;

export function companionFiles(text: string, id: string): Map<string, { path: string; content: string }>;

/** A section file's parts: the markup a reader copies, the script (its open tag's attributes and body), the styles. */
export function sectionParts(text: string): {
    markup: string;
    script: { attributes: string; body: string } | null;
    styles: string[];
};

/** The code a reader copies for a section; `{ file: false }`, the markup followed by the script's body. */
export function sectionSource(text: string, options?: { file?: boolean }): string;

/** A section file with the Source blocks of its template removed and the rest as it was. */
export function stripSourceBlocks(text: string): string;

/** A section file as the build compiles it: one source block holding its generated Source. */
export function withSource(text: string, options?: { file?: boolean }): string;

/** The Vite plugin that gives every demo section its generated Source, registered before `pdx()`. */
export function demoSourcePlugin(): Plugin;
