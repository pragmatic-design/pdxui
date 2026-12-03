// A hydrated error boundary around a <slot> keeps the host's children across a retry (#1594).
//
// A boundary clears everything between its markers to show its fallback, and keeps of it the children
// the host projected (renderer/projected.ts, #1365): it asks which those are through a resolver the slot
// projection sets the first time it projects. A hydrated host does not project — its children are where
// the server wrote them — so on a page where every host was hydrated nothing had set it: a Retry
// rendered a bare <slot> and the children were gone. pdx-error-boundary on the site's generated page.
//
// Its own file: the resolver is the module's, and any client mount that projects would set it.

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import * as core from '../src/index';
import { compile } from '../../compiler/src/plugin';
import { renderToString } from '../src/server/render-string';
import { installHydration } from '../src/hydrate/host';
import * as hydrateEntry from '../src/hydrate/index';
import { onGlobalError, clearGlobalErrorHandlers } from '../src/component/global-error';

/** A .pdx compiled as a production build compiles it, its component defined under `app-<name>`. */
function define(src: string, name: string, options: { ssr?: boolean; hydrate?: boolean }): string {
    const { code } = compile(src, `${name}.pdx`, [], undefined, { production: true, ...options });
    // Its imports from core and from core's hydrate entry (#1595), read off the modules here.
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core(?:\/hydrate)?';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)({ ...core, ...hydrateEntry });
    return `app-${name}`;
}

const fail = core.signal(false);
const label = core.computed(() => {
    if (fail()) throw new Error('child-boom');
    return 'child ok';
});

const HOST = `<template>
  @try {} {
    <slot></slot>
  } @catch (err, retry) {
    <p class="fallback">{{ err.message }}</p><button class="retry" @click="retry()">r</button>
  }
</template>
<script>
</script>
`;

beforeAll(() => {
    installHydration();
    core.component('hy-flaky-child', { render: () => core.html`<span class="child">${() => label()}</span>` });
});
afterEach(() => { clearGlobalErrorHandlers(); vi.restoreAllMocks(); });

async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
}

describe('a hydrated boundary around a slot', () => {
    it('shows its fallback again on a Retry that fails, and brings the same children back after the fix', async () => {
        onGlobalError(() => true);
        const serverTag = define(HOST, 'hb-s', { ssr: true });
        const clientTag = define(HOST, 'hb-c', { hydrate: true });
        const markup = renderToString(() => new Function('html', `return html\`<${serverTag}><hy-flaky-child id="kept"></hy-flaky-child></${serverTag}>\``)(core.html))
            .split(serverTag).join(clientTag);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const box = document.createElement('div');
        box.innerHTML = markup;
        document.body.appendChild(box);
        await settle();
        expect(warn, 'the host adopted its markup instead of rendering afresh').not.toHaveBeenCalled();
        const host = box.firstElementChild as HTMLElement;
        const kept = host.querySelector('#kept');
        expect(kept?.textContent).toBe('child ok');

        fail.set(true);
        await settle();
        expect(host.querySelector('.fallback')?.textContent).toBe('child-boom');

        // Still broken: the Retry renders the content, the child throws again, the fallback is back.
        (host.querySelector('.retry') as HTMLElement).click();
        await settle();
        expect(host.querySelector('slot'), 'the Retry rendered a bare slot').toBeNull();
        expect(host.querySelector('.fallback')?.textContent, 'the failing Retry did not show the fallback').toBe('child-boom');

        fail.set(false);
        (host.querySelector('.retry') as HTMLElement).click();
        await settle();
        expect(host.querySelector('.fallback')).toBeNull();
        expect(host.querySelector('#kept'), 'the Retry came back without the child').toBe(kept);
        expect(host.querySelector('#kept .child')?.textContent).toBe('child ok');
        box.remove();
    });
});
