// A floating element under an ancestor that is the containing block of its fixed descendants.
//
// `usePopover` places the content with `position: fixed` and the trigger's viewport coordinates. A
// `transform`, a `filter` or `contain: layout` on an ancestor (a framed preview, a dialog that
// animates in, a gallery's phone screen) makes that ancestor the box `left` and `top` are measured
// from, not the viewport: the panel landed shifted by the ancestor's own position, and was cut by its
// overflow. The composable measures where the content actually landed and takes the difference off.

import { describe, it, expect, afterEach } from 'vitest';
import { usePopover } from '../src/component/popover';

function rect(x: number, y: number, w: number, h: number): DOMRect {
    return { x, y, width: w, height: h, top: y, left: x, right: x + w, bottom: y + h,
        toJSON() { return this; } } as DOMRect;
}

/**
 * A trigger at (100, 100), 50×20, and an 80×40 floating element whose fixed `left`/`top` count from
 * an origin at (`originX`, `originY`): the viewport's when both are 0, a containing block's otherwise.
 * happy-dom lays nothing out, so the content reports where those styles would put it.
 */
function scene(originX: number, originY: number) {
    const trigger = document.createElement('button');
    const content = document.createElement('div');
    document.body.append(trigger, content);
    trigger.getBoundingClientRect = () => rect(100, 100, 50, 20);
    content.getBoundingClientRect = () => {
        const left = parseFloat(content.style.left);
        const top = parseFloat(content.style.top);
        if (Number.isNaN(left) || Number.isNaN(top)) return rect(0, 0, 80, 40);
        return rect(originX + left, originY + top, 80, 40);
    };
    return { trigger, content };
}

/** Opens a bottom-start popover with a 4px gap and returns where the content landed on screen. */
function landed(originX: number, originY: number) {
    const s = scene(originX, originY);
    const pop = usePopover({ trigger: 'manual', placement: 'bottom-start', offset: 4 });
    pop.setTrigger(s.trigger);
    pop.setContent(s.content);
    pop.open();
    const at = s.content.getBoundingClientRect();
    pop.dispose();
    return { left: at.left, top: at.top };
}

afterEach(() => { document.body.innerHTML = ''; });

describe('a floating element inside a containing block', () => {
    it('lands under its trigger when an ancestor is the containing block', () => {
        expect(landed(300, 200), 'placed in the ancestor\'s coordinates, shifted by its origin')
            .toEqual({ left: 100, top: 124 });
    });

    it('lands under its trigger with no such ancestor — the control', () => {
        expect(landed(0, 0)).toEqual({ left: 100, top: 124 });
    });
});
