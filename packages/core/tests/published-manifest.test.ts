// What a published package.json says to a consumer's resolver.
//
// Every `@pdxui/*` package exports a `development` condition that points at its source, so that the
// workspace runs without a prior build (see the comment on `@pdxui/design`'s root export). Published
// as it is, that condition reaches the consumer: Vite resolves `development` in `vite dev`, so a React,
// Vue or Angular app installing 1.0.0-beta.1 was sent to `@pdxui/ui/src/index.ts` and its `.pdx`
// components, and stopped on `No loader is configured for ".pdx" files`. Its production build, which
// does not resolve `development`, worked; that is why nothing saw it. A published package is its
// `dist/`, as #1009 already assumed.
//
// `publishedManifest` is the package.json the publish ships; `scripts/publish-local.mjs` writes it for
// the length of the publish (or the pack) and puts the workspace's own back after.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { publishedManifest } from '../../../scripts/publish-local.mjs';

const PACKAGES = join(__dirname, '..', '..');

interface Manifest { name: string; private?: boolean; exports?: unknown; gitHead?: string }

const published: Manifest[] = readdirSync(PACKAGES, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => join(PACKAGES, e.name, 'package.json'))
    .filter(existsSync)
    .map(f => JSON.parse(readFileSync(f, 'utf8')) as Manifest)
    .filter(m => m.name.startsWith('@pdxui/') && m.private !== true);

/** Every `[path, condition]` in an exports map, at any depth. */
function conditions(value: unknown, path = ''): [string, string][] {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    return Object.entries(value).flatMap(([k, v]) => [[path, k] as [string, string], ...conditions(v, `${path}/${k}`)]);
}

/** Every export entry left with no target at all. */
function emptied(value: unknown, path = ''): string[] {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    const own = Object.keys(value).filter(k => k !== '//');
    if (own.length === 0) return [path || '.'];
    return Object.entries(value).flatMap(([k, v]) => emptied(v, `${path}/${k}`));
}

describe('the package.json a publish ships', () => {
    it('has the published packages to check, and they carry the condition in the workspace', () => {
        expect(published.length).toBeGreaterThan(5);
        // The control: without it, the assertion below would pass on a workspace that had simply
        // dropped the condition, and the workspace needs it.
        const carrying = published.filter(m => conditions(m.exports).some(([, k]) => k === 'development'));
        expect(carrying.map(m => m.name).length).toBeGreaterThan(5);
    });

    it.each(published.map(m => [m.name, m] as const))('%s: no `development` condition reaches a consumer', (_name, m) => {
        const out = publishedManifest(m, 'abc123') as Manifest;
        expect(conditions(out.exports).filter(([, k]) => k === 'development')).toEqual([]);
        expect(emptied(out.exports), 'an export left with no target').toEqual([]);
        expect(out.gitHead).toBe('abc123');
    });

    it('keeps every other condition and leaves the workspace manifest as it was', () => {
        const ui = published.find(m => m.name === '@pdxui/ui')!;
        const before = JSON.stringify(ui);
        const out = publishedManifest(ui, 'abc123') as { exports: Record<string, unknown> };
        expect(out.exports['.']).toEqual({ types: './dist/index.d.ts', import: './dist/index.js' });
        expect(JSON.stringify(ui), 'the input was changed').toBe(before);
    });
});
