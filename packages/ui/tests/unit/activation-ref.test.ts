import { afterEach, expect, it } from 'vitest';
import { tick } from './helpers';
import '../../src/checkbox/pdx-checkbox.pdx';
import '../../src/radio/pdx-radio.pdx';
import '../../src/switch-toggle/pdx-switch.pdx';
import '../../src/toggle/pdx-toggle.pdx';

afterEach(() => { document.body.replaceChildren(); });

it.each(['checkbox', 'radio', 'switch', 'toggle'])('%s ref activates the native control exactly once', async tag => {
    const host = document.createElement('pdx-' + tag);
    document.body.appendChild(host);
    await tick(20);
    const model = tag === 'toggle' ? 'pressed' : 'checked';
    const writes: boolean[] = [];
    host.addEventListener(model + '-change', e => writes.push((e as CustomEvent).detail.value));
    const clicks: EventTarget[] = [];
    host.addEventListener('click', e => clicks.push(e.target!));
    host.click();
    await tick();
    expect(writes).toEqual([true]);
    expect(clicks).toEqual([host.querySelector('input,button')]);
    host.setAttribute('disabled', '');
    await tick();
    host.click();
    expect(writes).toEqual([true]);
    expect(clicks).toHaveLength(1);
});
