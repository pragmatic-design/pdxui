// A drawer's swipe-to-close (#1996): a top or bottom drawer starts the swipe only from its header,
// so a touch in a field or a scrolling list never drags the panel away, and every drawer closes only
// on a swipe toward its own edge, never on one away from it.
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/drawer/pdx-drawer.pdx';

type Drawer = HTMLElement & { open: boolean };

afterEach(() => { document.body.innerHTML = ''; });

const frames = (n = 3) => new Promise<void>((resolve) => {
    let left = n;
    const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step));
    requestAnimationFrame(step);
});

async function openDrawer(position: string): Promise<{ el: Drawer; panel: HTMLElement }> {
    const el = document.createElement('pdx-drawer') as Drawer;
    el.setAttribute('position', position);
    el.innerHTML = '<input data-test="field"><div data-test="list">rows</div>';
    document.body.appendChild(el);
    el.open = true;
    await frames();
    const panel = document.querySelector<HTMLElement>('.pdx-drawer');
    if (!panel) throw new Error('no drawer panel');
    return { el, panel };
}

/** A touch drag from `from`, by (dx, dy), released there. */
function drag(from: Element, dx: number, dy: number, x0 = 10, y0 = 10): void {
    const at = (type: string, x: number, y: number) =>
        from.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerType: 'touch', pointerId: 1, bubbles: true }));
    at('pointerdown', x0, y0);
    at('pointermove', x0 + dx, y0 + dy);
    at('pointerup', x0 + dx, y0 + dy);
}

describe('pdx-drawer swipe-to-close (#1996)', () => {
    it.each(['<span role="button">Action</span>', '<summary>More</summary>', '<label>Name</label>'])(
        'leaves a header interaction on %s alone', async markup => {
            const { el, panel } = await openDrawer('bottom');
            const header = panel.querySelector('[data-part="header"]')!;
            header.insertAdjacentHTML('beforeend', markup);
            drag(header.lastElementChild!, 0, 220);
            expect(el.open).toBe(true);
        });

    it.each(['pointercancel', 'lostpointercapture'])('restores a reversed drag on %s and ignores another finger', async type => {
        const { el, panel } = await openDrawer('bottom');
        const header = panel.querySelector('[data-part="header"]')!;
        const send = (name: string, clientY: number, pointerId = 1) =>
            header.dispatchEvent(new PointerEvent(name, { clientY, pointerId, bubbles: true, pointerType: 'touch' }));
        send('pointerdown', 0);
        send('pointermove', 75);
        expect(panel.style.transform).toContain('75px');
        send('pointermove', -5);
        expect.soft(panel.style.transform).not.toContain('75px');
        send('pointermove', 60);
        send('pointerup', 220, 2);
        expect.soft(el.open).toBe(true);
        send(type, 60);
        expect(panel.style.transition).toBe('');
        expect(panel.style.transform).toBe('');
        send('pointerup', 240);
        expect(el.open).toBe(true);
    });

    it('a bottom drawer does not start a swipe from a field or the body', async () => {
        const { el, panel } = await openDrawer('bottom');
        drag(panel.querySelector('[data-test="field"]')!, 0, 200);
        drag(panel.querySelector('[data-test="list"]')!, 0, 200);
        expect(el.open).toBe(true);
    });

    it('a bottom drawer closes on a swipe down from its header', async () => {
        const { el, panel } = await openDrawer('bottom');
        drag(panel.querySelector('[data-part="header"]')!, 0, 200);
        expect(el.open).toBe(false);
    });

    it('a bottom drawer does not close on a swipe up from its header', async () => {
        const { el, panel } = await openDrawer('bottom');
        drag(panel.querySelector('[data-part="header"]')!, 0, -200);
        expect(el.open).toBe(true);
    });

    it('a top drawer closes on a swipe up from its header, not down', async () => {
        const { el, panel } = await openDrawer('top');
        drag(panel.querySelector('[data-part="header"]')!, 0, 200);
        expect(el.open).toBe(true);
        drag(panel.querySelector('[data-part="header"]')!, 0, -200);
        expect(el.open).toBe(false);
    });

    it('a right drawer closes on a swipe right from its edge, not left', async () => {
        const { el, panel } = await openDrawer('right');
        drag(panel, -200, 0);
        expect(el.open).toBe(true);
        drag(panel, 200, 0);
        expect(el.open).toBe(false);
    });
});
