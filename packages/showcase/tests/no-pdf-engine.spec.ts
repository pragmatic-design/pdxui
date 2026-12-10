import { test, expect } from './fixture';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// An app that does not use @pdxui/pdf ships no pdf.js (#1714). pdf.js is an optional peer of
// @pdxui/pdf alone: no other package depends on it, so nothing should drag ~500 KB of it into an
// app built with ui, router and the framework, which is what the showcase is.
//
// The marker is a name pdf.js exports and a bundle keeps, since a dynamic import's namespace is
// read by name: packages/pdf/tests/engine.spec.ts asserts that it IS in the pdf.js chunk of a build
// that uses the engine, so its absence here means something.
const MARKER = 'GlobalWorkerOptions';
const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'assets');

test('the showcase build carries no pdf.js', () => {
    const js = readdirSync(DIST).filter((f) => f.endsWith('.js'));
    expect(js.length, 'no build on disk to read').toBeGreaterThan(0);
    const carrying = js.filter((f) => readFileSync(resolve(DIST, f), 'utf8').includes(MARKER));
    expect(carrying, 'these chunks carry pdf.js').toEqual([]);
});
