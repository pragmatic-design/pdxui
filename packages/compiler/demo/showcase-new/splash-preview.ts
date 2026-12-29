import '@pdxui/core/boot/splash';
import { splashReady } from '@pdxui/core';

const main = document.querySelector('main')!;
const heading = main.querySelector('h1')!;
const details = main.querySelector('p')!;
const retry = main.querySelector('button')!;

function showOrders() {
    heading.textContent = '3 orders ready';
    details.textContent = 'Two coffees and a pot of tea';
    retry.hidden = true;
    main.hidden = false;
}

function showError() {
    heading.textContent = 'Orders unavailable';
    details.textContent = 'The register is offline.';
    main.hidden = retry.hidden = false;
}

retry.onclick = () => {
    showOrders();
    heading.tabIndex = -1;
    heading.focus();
    document.dispatchEvent(new Event('demo-retried'));
};

// The buttons in the parent settle this request instead of a network response.
const request = new Promise<void>((resolve, reject) => {
    const owner = new AbortController();
    document.addEventListener('demo-ready', () => { owner.abort(); resolve(); }, { signal: owner.signal });
    document.addEventListener('demo-failed', () => { owner.abort(); reject(new Error('Offline')); }, { signal: owner.signal });
});
splashReady(request);
request.then(showOrders, showError);
document.body.dataset.preview = 'listening';
