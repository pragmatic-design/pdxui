import { afterEach, expect, it } from 'vitest';
import { cleanup } from './helpers';
import '../../src/checkbox-group/pdx-checkbox-group.pdx';
import '../../src/radio-group/pdx-radio-group.pdx';
import '../../src/button-group/pdx-button-group.pdx';
import '../../src/toggle-group/pdx-toggle-group.pdx';
import '../../src/input-group/pdx-input-group.pdx';
import '../../src/button/pdx-button.pdx';
import '../../src/toggle/pdx-toggle.pdx';
import '../../src/radio/pdx-radio.pdx';
import '../../src/checkbox/pdx-checkbox.pdx';

const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
afterEach(cleanup);

it.each(['checkbox', 'radio', 'button', 'toggle', 'input'])('reconciles the disabled children of a %s group', async type => {
    const group = document.createElement('pdx-' + type + '-group');
    const child = () => document.createElement(type === 'input' ? 'input' : 'pdx-' + type);
    const fixed = child(), first = child(), added = child();
    fixed.setAttribute('disabled', '');
    group.append(fixed, first);
    document.body.append(group);
    await settle();
    expect.soft(fixed.hasAttribute('disabled')).toBe(true);
    group.setAttribute('disabled', '');
    await settle();
    group.prepend(added);
    await settle();
    expect.soft(added.hasAttribute('disabled')).toBe(true);
    group.removeAttribute('disabled');
    await settle();
    expect.soft(first.hasAttribute('disabled')).toBe(false);
    expect.soft(added.hasAttribute('disabled')).toBe(false);
    expect(fixed.hasAttribute('disabled')).toBe(true);
});

it.each(['checkbox', 'radio', 'toggle'])('restores the selected %s after replacement', async type => {
    const group = document.createElement('pdx-' + type + '-group');
    group.setAttribute('value', 'a');
    const child = () => {
        const el = document.createElement('pdx-' + type);
        el.setAttribute('value', 'a');
        return el;
    };
    group.append(child());
    document.body.append(group);
    await settle();
    const next = child();
    group.replaceChildren(next);
    await settle();
    expect(next.hasAttribute(type === 'toggle' ? 'pressed' : 'checked')).toBe(true);
});

it('tracks the name of a radio group', async () => {
    const group = document.createElement('pdx-radio-group');
    const radio = document.createElement('pdx-radio');
    group.append(radio);
    document.body.append(group);
    await settle();
    group.setAttribute('name', 'changed');
    await settle();
    expect(radio.getAttribute('name')).toBe('changed');
});
