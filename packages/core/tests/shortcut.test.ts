import { describe, expect, it } from 'vitest';
import { matchesPrimaryShortcut, runCommandShortcut } from '../src/component/shortcut';

it('leaves a claimed command to the innermost scope and ignores held or composing keys', () => {
    const event = new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, cancelable: true });
    expect(matchesPrimaryShortcut(event, 'Enter')).toBe(true);
    expect(matchesPrimaryShortcut(event, 'k')).toBe(false);
    event.preventDefault();
    expect(matchesPrimaryShortcut(event, 'Enter')).toBe(false);
    for (const flags of [{ ctrlKey: true }, { isComposing: true }, { repeat: true }, { shiftKey: true }, { altKey: true }]) {
        const key = new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, ...flags });
        expect(matchesPrimaryShortcut(key, 'Enter', true)).toBe(false);
    }
});

it('allows a switch or radio to invoke a command but leaves editing and modal scopes alone', () => {
    const group = document.createElement('section');
    group.innerHTML = '<input type="checkbox" role="switch"><input type="radio"><input><textarea></textarea>'
        + '<select></select><div role="textbox"><button></button></div><dialog open><input type="checkbox"></dialog>';
    const accepted: boolean[] = [];
    group.addEventListener('keydown', event => { accepted.push(matchesPrimaryShortcut(event, 'Enter')); });
    for (const target of group.querySelectorAll('input, textarea, select, button')) {
        target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ctrlKey: true, key: 'Enter' }));
    }
    expect(accepted).toEqual([true, true, false, false, false, false, false]);
});

describe('runCommandShortcut', () => {
    const press = (key = 'Enter', flags: KeyboardEventInit = {}) =>
        new KeyboardEvent('keydown', { key, ctrlKey: true, cancelable: true, bubbles: true, ...flags });

    it('only claims an unambiguous enabled command, leaving display shortcuts alone', () => {
        const ran: string[] = [];
        const first = { primaryKey: 'Enter', action: () => { ran.push('first'); } };
        const second = { ...first, action: () => { ran.push('second'); } };
        for (const choices of [[first, second], [{ ...first, disabled: true }], [{ primaryKey: 'Enter' }]]) {
            const event = press();
            expect(runCommandShortcut(event, choices)).toBe(false);
            expect(event.defaultPrevented).toBe(false);
        }
        const displayOnly = { shortcut: 'Ctrl P', action: first.action };
        expect(runCommandShortcut(press('p'), [displayOnly])).toBe(false);
        const event = press();
        expect(runCommandShortcut(event, [{ ...first, disabled: true }, second])).toBe(true);
        expect(event.defaultPrevented).toBe(true);
        expect(runCommandShortcut(event, [first])).toBe(false);
        expect(ran).toEqual(['second']);
    });

    it('reads the current route at invocation and respects typing, IME and focus scope', () => {
        const outer = document.createElement('main');
        const panel = document.createElement('section');
        outer.append(panel);
        panel.innerHTML = '<button>Tools</button><input>';
        const ran: string[] = [];
        const commands = (name: string) => [{ primaryKey: 'j', action: () => { ran.push(name); } }];
        let items = commands('editor');
        panel.addEventListener('keydown', e => runCommandShortcut(e, items));
        outer.addEventListener('keydown', e => runCommandShortcut(e, commands('shell')));
        panel.lastElementChild!.dispatchEvent(press('j'));
        for (const flags of [{ isComposing: true }, { repeat: true }, { shiftKey: true }, { altKey: true }]) {
            panel.firstElementChild!.dispatchEvent(press('j', flags));
        }
        panel.firstElementChild!.dispatchEvent(press('j'));
        items = commands('review');
        panel.firstElementChild!.dispatchEvent(press('j', { ctrlKey: false, metaKey: true }));
        items = [];
        panel.firstElementChild!.dispatchEvent(press('j'));
        expect(ran).toEqual(['editor', 'review', 'shell']);
    });
});
