import { afterEach, expect, it, vi } from 'vitest';
import { clearComponentStrings, registerComponentStrings, setComponentStrings } from '@pdxui/core';
import '../../src/rich-text/pdx-rich-text.pdx';
import { MinimalKit } from '../../src/rich-text/extensions/starter-kit';
import { shortcut, type Extension, type CommandFn } from '../../src/rich-text/state/plugin';
import { toggleMark } from '../../src/rich-text/commands/base';
import { parseToolbarConfig } from '../../src/rich-text/toolbar/toolbar';
import { cleanup } from './helpers';

const mark: CommandFn = (state, dispatch) => state.selection.anchor !== state.selection.head
    && toggleMark('bold')(state, dispatch);
const review: Extension = {
    name: 'review',
    commands: () => ({ review: mark }),
    keymap: () => ({ 'Mod-Shift-e': shortcut('reviewNote', 'editing', mark) }),
    buttons: { review: { label: 'reviewNote', icon: 'bold', isActive: state => state.selection.anchor !== state.selection.head } },
};

afterEach(() => {
    cleanup();
    clearComponentStrings();
});

it('keeps contributions local and never treats inherited keys as buttons', () => {
    const groups = parseToolbarConfig('review | bold', [review]);
    expect(groups[0]?.[0]).toMatchObject({ name: 'review', label: 'reviewNote', command: 'review' });
    expect(parseToolbarConfig('review')).toEqual([]);
    expect(parseToolbarConfig('constructor toString __proto__', [review])).toEqual([]);
});

it('places a translated command on the toolbar and respects its dry run', async () => {
    registerComponentStrings('rich-text', { reviewNote: 'Review' });
    const el = document.createElement('pdx-rich-text');
    Object.assign(el, { toolbar: 'review | undo', extensions: [MinimalKit, review] });
    document.body.append(el);
    const button = () => el.querySelector('[data-command="review"]');
    await vi.waitFor(() => expect(button()).toBeTruthy());
    expect(button()!.getAttribute('aria-disabled')).toBe('true');
    expect(button()!.getAttribute('aria-label')).toContain('Review');
    setComponentStrings('rich-text', { reviewNote: 'Revisiona' });
    await vi.waitFor(() => expect(button()!.getAttribute('aria-label')).toContain('Revisiona'));
});
