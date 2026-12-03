// pdx-image's lightbox as a gallery, with zoom and a toolbar (#1612).
//
// Images with `lightbox` and the same `lightboxGroup` page through one viewer in document order:
// a counter, previous and next, the arrows and Home/End. Without a group the viewer shows one
// image and nothing to page with. `+`, `-` and `0` zoom; a new image starts at fit. The toolbar
// downloads what is shown and opens it in a new tab, but not a blob: source, which a new tab cannot
// open for another origin.

import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { cleanup, tick } from './helpers';
import '../../src/image/pdx-image.pdx';

// The viewer is a module pdx-image fetches when it draws a lightbox trigger; in a page it has
// arrived by the time anyone clicks. Here the first test would click before it did.
beforeAll(() => import('../../src/image/lightbox'));

const svg = (fill: string) =>
    `data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22 fill=%22${fill}%22/%3E`;
const RED = svg('red'), GREEN = svg('green'), BLUE = svg('blue');

const lightbox = () => document.querySelector('.pdx-img-lightbox') as HTMLElement | null;
const shown = () => lightbox()!.querySelector('.pdx-img-lightbox-stage img') as HTMLImageElement;
const counter = () => lightbox()!.querySelector('.pdx-img-lightbox-counter');
const button = (name: string) =>
    [...lightbox()!.querySelectorAll('button, a')].find((b) => b.getAttribute('aria-label') === name) as HTMLElement | undefined;
const key = (k: string) => {
    const target = document.activeElement ?? document.body;
    const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    return ev;
};
const scale = () => Number(/scale\(([\d.]+)\)/.exec(shown().style.transform)?.[1] ?? '1');

/** Mount `html`, say every image loaded (happy-dom loads none), and return the triggers in order. */
async function mount(html: string): Promise<HTMLElement[]> {
    document.body.innerHTML = html;
    await tick(20);
    for (const img of document.querySelectorAll('img.pdx-img')) img.dispatchEvent(new Event('load'));
    return [...document.querySelectorAll('pdx-image .pdx-img-wrapper')] as HTMLElement[];
}

async function open(trigger: HTMLElement): Promise<void> {
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await tick();
    expect(lightbox(), 'the lightbox did not open').not.toBeNull();
}

const GALLERY = `
    <pdx-image lazy="false" placeholder="none" lightbox lightbox-group="trip" alt="Red" caption="Red barn" src="${RED}"></pdx-image>
    <pdx-image lazy="false" placeholder="none" lightbox lightbox-group="trip" alt="Green" src="${GREEN}"></pdx-image>
    <pdx-image lazy="false" placeholder="none" lightbox alt="Alone" src="${BLUE}"></pdx-image>
    <pdx-image lazy="false" placeholder="none" lightbox lightbox-group="trip" alt="Blue" caption="Blue lake" src="${BLUE}"></pdx-image>`;

beforeEach(cleanup);
afterEach(() => lightbox()?.remove());

describe('a gallery', () => {
    it('opening the second image of a group of three shows «2 / 3», and is named after it', async () => {
        const [, green] = await mount(GALLERY);
        await open(green);
        expect(counter()?.textContent).toBe('2 / 3');
        expect(shown().src).toBe(GREEN);
        // No caption: the dialog is named by the image's alt.
        expect(lightbox()!.getAttribute('aria-label')).toBe('Green');
    });

    it('→ shows the next image of the group, skipping one outside it; ← comes back', async () => {
        const [, green] = await mount(GALLERY);
        await open(green);
        expect(key('ArrowRight').defaultPrevented).toBe(true);
        expect(counter()?.textContent).toBe('3 / 3');
        expect(shown().src).toBe(BLUE);
        expect(lightbox()!.getAttribute('aria-label')).toBe('Blue lake');
        key('ArrowLeft');
        expect(counter()?.textContent).toBe('2 / 3');
    });

    it('Home shows the first and End the last', async () => {
        const [, green] = await mount(GALLERY);
        await open(green);
        key('Home');
        expect(counter()?.textContent).toBe('1 / 3');
        expect(shown().src).toBe(RED);
        expect(lightbox()!.getAttribute('aria-label')).toBe('Red barn');
        key('End');
        expect(counter()?.textContent).toBe('3 / 3');
    });

    it('the next and previous buttons page too, and wrap at the ends', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        button('Previous image')!.click();
        expect(counter()?.textContent).toBe('3 / 3');
        button('Next image')!.click();
        expect(counter()?.textContent).toBe('1 / 3');
    });

    it('Escape returns focus to the image that opened it after Tab moved it within the viewer', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        key('Tab');
        expect(lightbox()!.contains(document.activeElement), 'Tab left the viewer').toBe(true);
        key('Escape');
        await tick();
        expect(lightbox()).toBeNull();
        expect(document.activeElement).toBe(red);
    });

    it('Escape closes it and returns focus to the image that opened it, after paging', async () => {
        const [, green] = await mount(GALLERY);
        await open(green);
        key('ArrowRight');
        key('Escape');
        await tick();
        expect(lightbox()).toBeNull();
        expect(document.activeElement).toBe(green);
    });
});

describe('a lightbox with no group', () => {
    it('has no counter and no previous or next', async () => {
        const triggers = await mount(GALLERY);
        await open(triggers[2]);
        expect(counter()).toBeNull();
        expect(button('Previous image')).toBeUndefined();
        expect(button('Next image')).toBeUndefined();
        key('ArrowRight');
        expect(shown().src).toBe(BLUE);
    });
});

describe('zoom', () => {
    it('+ zooms in, - zooms out, 0 goes back to fit, never past 4×', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        expect(scale()).toBe(1);
        expect(key('+').defaultPrevented).toBe(true);
        expect(scale()).toBeGreaterThan(1);
        key('-');
        expect(scale()).toBe(1);
        key('-');
        expect(scale(), 'zoomed out past fit').toBe(1);
        for (let i = 0; i < 10; i++) key('+');
        expect(scale()).toBe(4);
        key('0');
        expect(scale()).toBe(1);
    });

    it('the toolbar zooms in and out', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        button('Zoom in')!.click();
        expect(scale()).toBeGreaterThan(1);
        button('Zoom out')!.click();
        expect(scale()).toBe(1);
    });

    it('a double-click toggles fit and 2×', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        shown().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        expect(scale()).toBe(2);
        shown().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        expect(scale()).toBe(1);
    });

    it('the zoom resets when the image changes', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        key('+');
        key('ArrowRight');
        expect(scale()).toBe(1);
    });
});

describe('the toolbar', () => {
    it('downloads and opens in a new tab what is shown, and follows the image', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        const download = button('Download') as HTMLAnchorElement;
        expect(download.tagName).toBe('A');
        expect(download.hasAttribute('download')).toBe(true);
        expect(download.getAttribute('href')).toBe(RED);
        const tab = button('Open in a new tab') as HTMLAnchorElement;
        expect(tab.getAttribute('target')).toBe('_blank');
        expect(tab.getAttribute('rel')).toBe('noopener');
        expect(tab.getAttribute('href')).toBe(RED);
        expect(tab.hidden).toBe(false);
        key('ArrowRight');
        expect(download.getAttribute('href')).toBe(GREEN);
        expect(tab.getAttribute('href')).toBe(GREEN);
    });

    it('hides «Open in a new tab» for a blob: source, and keeps Download', async () => {
        await mount(`<pdx-image lazy="false" placeholder="none" lightbox alt="Private" src="${RED}"></pdx-image>`);
        // What an authSrc image shows: its <img> is given the object URL of what it fetched.
        const img = document.querySelector('img.pdx-img') as HTMLImageElement;
        img.src = 'blob:https://app.example/8a4c';
        await open(document.querySelector('pdx-image .pdx-img-wrapper') as HTMLElement);
        expect(button('Download')!.getAttribute('href')).toBe('blob:https://app.example/8a4c');
        expect((button('Open in a new tab') as HTMLAnchorElement).hidden).toBe(true);
    });

    it('the close button is in the toolbar, keeps its name, and has the focus on open', async () => {
        const [red] = await mount(GALLERY);
        await open(red);
        const close = lightbox()!.querySelector('.pdx-img-lightbox-toolbar button.pdx-img-lightbox-close') as HTMLButtonElement;
        expect(close.getAttribute('aria-label')).toBe('Close');
        expect(document.activeElement).toBe(close);
    });
});
