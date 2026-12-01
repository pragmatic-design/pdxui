// The playground's preview frame: compiles the source the playground page sends and shows it.
//
// A document of its own, built on its own (vite.playground-frame.config.ts), so its runtime is its
// own too: the snippet's component, the <pdx-*> it uses and the error handler below share one core,
// and none of it is in the chunks of the site's pages.

import { onGlobalError } from '@pdxui/core';
// Every <pdx-*>, so the snippet's template can use any of them.
import '@pdxui/ui/all';
import { compilePdx } from './playground-compile';
import {
    PG_HEIGHT, PG_READY, PG_RUN, PG_STATUS, PG_THEME,
    type PlaygroundRun, type PlaygroundStatus, type PlaygroundTheme, type PlaygroundToFrame,
} from './playground-protocol';

const preview = document.getElementById('preview')!;

function post(message: object): void {
    window.parent.postMessage(message, location.origin);
}

function report(ok: boolean, status: string, error: string): void {
    const message: PlaygroundStatus = { type: PG_STATUS, ok, status, error };
    post(message);
}

function applyTheme({ theme, scheme }: PlaygroundTheme): void {
    document.documentElement.setAttribute('pdx-theme', theme);
    document.documentElement.setAttribute('pdx-scheme', scheme);
}

// A component that throws while it renders surfaces here. Set during a run, it also keeps the run
// from reporting the component as compiled.
let failed = false;
onGlobalError((error) => {
    failed = true;
    report(false, '✗ runtime error', error instanceof Error ? error.message : String(error));
});

function run(message: PlaygroundRun): void {
    applyTheme(message);
    failed = false;
    try {
        const { tag } = compilePdx(message.src);
        preview.innerHTML = `<${tag}></${tag}>`;
        if (!failed) report(true, '✓ compiled', '');
    } catch (error) {
        report(false, '✗ compile error', error instanceof Error ? error.message : String(error));
    }
}

// Only the page that frames this one, on this origin, is heard: the source a run compiles is the
// one its textarea holds (see playground-compile.ts, «INVARIANT»).
window.addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window.parent || e.origin !== location.origin) return;
    const data: PlaygroundToFrame | null = e.data;
    if (data?.type === PG_RUN) run(data);
    else if (data?.type === PG_THEME) applyTheme(data);
});

// The page sizes the frame to what it shows: a frame has no height of its own content.
new ResizeObserver(() => {
    post({ type: PG_HEIGHT, height: Math.ceil(document.body.getBoundingClientRect().height) });
}).observe(document.body);

post({ type: PG_READY });
