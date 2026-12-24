import { defer, html, signal } from '@pdxui/core';

// Only this synthetic draft is explicitly carried over a document reload.
const live = signal(sessionStorage.getItem('draft') ?? '');
sessionStorage.removeItem('draft');
const committed = signal('');
const start = signal(false);
const modulePath = new URL('/input-module.js', location.origin).href;
let attempts = 0;
function restart() {
    sessionStorage.setItem('draft', live());
    location.reload();
}

document.body.append(html`
    <input id="live" ::value=${live}>
    <input id="commit" ::value.lazy=${committed}>
    <output id="preview">${live}</output>
    <output id="saved">${committed}</output>
    <button id="open" @click=${() => start.set(true)}>Open</button>
    ${defer({
        when: start,
        error: (_, retry) => html`
            <span role="alert">Module unavailable</span>
            <button id="retry" @click=${retry}>Retry</button>
            <button id="restart" @click=${restart}>Save draft and reload</button>
        `,
    }, () => {
        document.body.dataset.attempts = String(++attempts);
        return import(/* @vite-ignore */ modulePath);
    }, mod => html`<strong>${mod.default}</strong>`)}
`);
document.documentElement.setAttribute('data-pdx-ready', '');
