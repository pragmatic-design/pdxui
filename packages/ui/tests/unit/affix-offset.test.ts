import { expect, it } from 'vitest';
import '../../src/affix/pdx-affix.pdx';

const frame = () => new Promise(requestAnimationFrame);

it('reapplies a changed offset and releases the placeholder when scrolling back', async () => {
    const affix = Object.assign(document.createElement('pdx-affix'), { offsetTop: 0 });
    const changes: boolean[] = [];
    affix.addEventListener('affixed-change', event => changes.push((event as CustomEvent).detail.value));
    document.body.append(affix);
    try {
        await frame();
        window.dispatchEvent(new Event('scroll'));
        await frame();
        expect(affix.style.position).toBe('fixed');
        affix.offsetTop = 31;
        await frame();
        await frame();
        expect(affix.style.top).toBe('31px');
        const placeholder = affix.previousElementSibling!;
        placeholder.getBoundingClientRect = () => new DOMRect(0, 200, 150, 40);
        window.dispatchEvent(new Event('scroll'));
        await frame();
        expect(affix.style.position).toBe('');
        expect(placeholder.isConnected).toBe(false);
        expect(changes).toEqual([true, false]);
    } finally {
        affix.remove();
    }
});
