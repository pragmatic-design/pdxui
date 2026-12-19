// What the dev server keeps about a .pdx follows the file while the server runs.
//
// Two things it kept past the file (#1957): the tag a deleted file defined, so a new file with that
// tag failed PDX_TAG_COLLISION against a file that no longer exists; and the route table, scanned at
// start, so a page whose `@page` path changed kept answering at the old path until a restart.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pdx } from '../src/plugin';

let root: string;

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'pdx-dev-files-'));
    mkdirSync(join(root, 'src', 'a'), { recursive: true });
    mkdirSync(join(root, 'src', 'b'), { recursive: true });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

const CARD = '<template><p>card</p></template>\n<script>\nlet _n = $signal(0);\n</script>\n';
const page = (path: string) => `<template>\n  <p>page</p>\n</template>\n\n<script>\n@page '${path}';\n</script>\n`;
const at = (rel: string) => join(root, rel).replace(/\\/g, '/');

/** The slice of Vite's dev server the plugin touches, recorded. */
function fakeServer() {
    const handlers: Record<string, ((f: string) => void)[]> = {};
    const sent: unknown[] = [];
    const invalidated: string[] = [];
    return {
        sent,
        invalidated,
        fire(event: string, file: string) { (handlers[event] ?? []).forEach(h => h(file)); },
        watcher: { on(event: string, h: (f: string) => void) { (handlers[event] ??= []).push(h); } },
        ws: { send(payload: unknown) { sent.push(payload); } },
        moduleGraph: {
            getModulesByFile: () => undefined,
            getModuleById: () => undefined,
            idToModuleMap: new Map<string, { id: string }>([['\0virtual:pdx-routes', { id: '\0virtual:pdx-routes' }]]),
            invalidateModule(m: { id: string }) { invalidated.push(m.id); },
        },
        config: { root },
    };
}

/** The plugin as `vite dev` starts it, with its transform, its hot update and its route table. */
function devPlugin() {
    const [p] = pdx();
    (p.config as (c: object, e: { command: string }) => void)({}, { command: 'serve' });
    (p.configResolved as (c: { root: string; server: { fs: { allow: string[] } } }) => void)(
        { root, server: { fs: { allow: [] } } });
    (p.buildStart as () => void)();
    const server = fakeServer();
    (p.configureServer as (s: unknown) => void)(server);
    const transform = p.transform as (this: { error(m: string): never }, code: string, id: string) => { code: string };
    const ctx = { error(m: string): never { throw new Error(m); } };
    return {
        server,
        compile: (rel: string, code: string) => transform.call(ctx, code, at(rel)),
        hotUpdate: (rel: string) => (p.handleHotUpdate as (c: unknown) => Promise<unknown>)({
            file: at(rel),
            read: async () => readFileSync(join(root, rel), 'utf-8'),
            server,
        }),
        table: () => (p.load as (id: string) => string | undefined)('\0virtual:pdx-routes') ?? '',
    };
}

describe('a deleted .pdx gives its tag back', () => {
    it('a new file may define the tag a deleted one defined', () => {
        writeFileSync(join(root, 'src', 'a', 'card.pdx'), CARD);
        const dev = devPlugin();
        dev.compile('src/a/card.pdx', CARD);

        rmSync(join(root, 'src', 'a', 'card.pdx'));
        dev.server.fire('unlink', join(root, 'src', 'a', 'card.pdx'));

        writeFileSync(join(root, 'src', 'b', 'card.pdx'), CARD);
        expect(() => dev.compile('src/b/card.pdx', CARD), 'a collision with a file that is gone').not.toThrow();
    });

    it('the control: while the first file exists, the second still collides', () => {
        writeFileSync(join(root, 'src', 'a', 'card.pdx'), CARD);
        const dev = devPlugin();
        dev.compile('src/a/card.pdx', CARD);
        expect(() => dev.compile('src/b/card.pdx', CARD)).toThrow(/PDX_TAG_COLLISION/);
    });
});

describe('a page whose @page path changes is routed at the new path', () => {
    it('rescans the route table, invalidates it and reloads', async () => {
        writeFileSync(join(root, 'src', 'kept.pdx'), page('/kept'));
        writeFileSync(join(root, 'src', 'moved.pdx'), page('/old'));
        const dev = devPlugin();
        expect(dev.table()).toContain('"/old"');

        writeFileSync(join(root, 'src', 'moved.pdx'), page('/new'));
        await dev.hotUpdate('src/moved.pdx');

        expect(dev.table(), 'the table still serves the old path').toContain('"/new"');
        expect(dev.table()).not.toContain('"/old"');
        expect(dev.table()).toContain('"/kept"');
        expect(dev.server.invalidated, 'the route table module was not invalidated').toContain('\0virtual:pdx-routes');
        expect(dev.server.sent).toContainEqual(expect.objectContaining({ type: 'full-reload' }));
    });

    it('the control: a save that keeps the path does not reload the page', async () => {
        writeFileSync(join(root, 'src', 'same.pdx'), page('/same'));
        const dev = devPlugin();

        writeFileSync(join(root, 'src', 'same.pdx'), page('/same').replace('<p>page</p>', '<p>edited</p>'));
        await dev.hotUpdate('src/same.pdx');

        expect(dev.server.sent, 'an edit that keeps the route must stay a hot update').toEqual([]);
        expect(dev.server.invalidated).not.toContain('\0virtual:pdx-routes');
    });
});
