// pdx-checkbox-group must track what the user clicks. It listens to its children and announces
// its own value, `value-change` (#480), on the same host: its handler must not take its own event
// for a child's — it toggled the joined string ("a,b") as a value and emitted again, 41 events for one
// click with `:value` bound. The group's value reflects the children, and the group does not write
// `el.className = …`, which would wipe every class the author put on the element.

import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/checkbox/pdx-checkbox.pdx';
import '../../src/checkbox-group/pdx-checkbox-group.pdx';

type Group = HTMLElement & { value: string };

async function until<T>(pick: () => T | null | undefined, what: string): Promise<T> {
    for (let i = 0; i < 30; i++) {
        const found = pick();
        if (found) return found;
        await new Promise(r => requestAnimationFrame(r));
    }
    throw new Error(`never appeared: ${what}`);
}

async function createGroup(attrs: Record<string, string> = {}): Promise<{ group: Group; inputs: HTMLInputElement[] }> {
    const wrap = document.createElement('div');
    const group = document.createElement('pdx-checkbox-group') as Group;
    for (const [k, v] of Object.entries(attrs)) group.setAttribute(k, v);
    group.innerHTML = `
        <pdx-checkbox value="a">A</pdx-checkbox>
        <pdx-checkbox value="b">B</pdx-checkbox>
        <pdx-checkbox value="c">C</pdx-checkbox>`;
    wrap.appendChild(group);
    document.body.appendChild(wrap);
    const inputs = await until(() => {
        const found = [...group.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
        return found.length === 3 ? found : null;
    }, 'three checkbox inputs');
    await until(() => (group.getAttribute('role') === 'group' ? group : null), 'the group wiring');
    return { group, inputs };
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('pdx-checkbox-group follows its children', () => {
    it('clicking a and c gives value "a,c", with one event per click on the group', async () => {
        const { group, inputs } = await createGroup();
        const seen: Array<{ value: string }> = [];
        group.addEventListener('value-change', (e) => {
            if (e.target === group) seen.push((e as CustomEvent).detail);
        });
        inputs[0].click();
        inputs[2].click();
        expect(group.value).toBe('a,c');
        expect(seen).toEqual([{ value: 'a' }, { value: 'a,c' }]);
    });

    it('a parent that binds the value back does not start a loop', async () => {
        const { group, inputs } = await createGroup();
        let count = 0;
        group.addEventListener('value-change', (e) => {
            if (e.target !== group) return;
            count++;
            if (count > 50) return; // circuit breaker: the defect looped
            group.value = (e as CustomEvent).detail.value; // what `::value` does
        });
        inputs[1].click();
        await new Promise(r => requestAnimationFrame(r));
        expect(count).toBe(1);
        expect(group.value).toBe('b');
    });

    it('unchecking removes the value', async () => {
        const { group, inputs } = await createGroup();
        inputs[0].click();
        inputs[1].click();
        inputs[0].click();
        expect(group.value).toBe('b');
    });

    it('keeps the classes the author put on the host', async () => {
        const { group } = await createGroup({ class: 'er-signs', orientation: 'horizontal' });
        expect(group.classList.contains('er-signs')).toBe(true);
        expect(group.classList.contains('pdx-choice-group')).toBe(true);
        group.setAttribute('orientation', 'vertical');
        await new Promise(r => requestAnimationFrame(r));
        expect(group.classList.contains('er-signs')).toBe(true);
        expect(group.classList.contains('horizontal')).toBe(false);
    });

    // An array model (#1996): `val.split is not a function` at the first value given as an array, though
    // the form value was an array already. Given an array, the group answers in an array.
    it('an array value checks its children, and a click answers in an array', async () => {
        const { group, inputs } = await createGroup();
        (group as unknown as { value: string[] }).value = ['a', 'c'];
        await until(() => (inputs[2].closest('pdx-checkbox')!.hasAttribute('checked') ? true : null), 'c checked');
        expect(inputs[0].closest('pdx-checkbox')!.hasAttribute('checked')).toBe(true);
        expect(inputs[1].closest('pdx-checkbox')!.hasAttribute('checked')).toBe(false);

        const seen: unknown[] = [];
        group.addEventListener('value-change', (e) => { if (e.target === group) seen.push((e as CustomEvent).detail.value); });
        inputs[1].click();
        expect(group.value).toEqual(['a', 'c', 'b']);
        expect(seen).toEqual([['a', 'c', 'b']]);
    });

    it('the control: a string value still answers in a string', async () => {
        const { group, inputs } = await createGroup();
        group.value = 'a';
        await until(() => (inputs[0].closest('pdx-checkbox')!.hasAttribute('checked') ? true : null), 'a checked');
        inputs[1].click();
        expect(group.value).toBe('a,b');
    });

    it('the control: setting value from outside checks the children and emits nothing', async () => {
        const { group, inputs } = await createGroup();
        let count = 0;
        group.addEventListener('value-change', (e) => { if (e.target === group) count++; });
        group.value = 'b';
        await until(() => (inputs[1].closest('pdx-checkbox')!.hasAttribute('checked') ? true : null), 'b checked');
        expect(count).toBe(0);
    });
});
