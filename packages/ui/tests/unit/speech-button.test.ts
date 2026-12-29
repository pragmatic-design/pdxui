import { afterEach, expect, it, vi } from 'vitest';
import type { DictationRequest } from '@pdxui/core';
import { cleanup, tick } from './helpers';
import '../../src/speech-button/pdx-speech-button.pdx';
import '../../src/input/pdx-input.pdx';
import '../../src/textarea/pdx-textarea.pdx';
import '../../src/chat/pdx-chat.pdx';

afterEach(cleanup);

async function setup(tag = 'textarea') {
    const target = document.createElement(tag);
    target.id = 'message';
    document.body.append(target);
    const turns: DictationRequest[] = [];
    const el = Object.assign(document.createElement('pdx-speech-button'), {
        provider: (turn: DictationRequest) => {
            turns.push(turn);
            return () => turn.end();
        },
        disabled: false,
        language: 'it-IT',
        continuous: true,
    });
    el.setAttribute('for', target.id);
    document.body.append(el);
    await tick();
    const field = (target.matches('textarea,input') ? target : target.querySelector('textarea,input')) as HTMLTextAreaElement | HTMLInputElement;
    const toggle = () => el.querySelector<HTMLButtonElement>('[data-part=trigger]')!.click();
    return { target, field, el, toggle, turns };
}

it.each(['input', 'textarea', 'pdx-input', 'pdx-textarea', 'pdx-chat'])('dictates into a selection in %s without sending', async tag => {
    const { target, field, toggle, turns, el } = await setup(tag);
    const commit = vi.fn(), send = vi.fn();
    field.value = 'Ciao Eva!';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
    field.setSelectionRange(5, 8);
    target.addEventListener('change', commit);
    target.addEventListener('pdx-send', send);
    expect(turns).toHaveLength(0);
    toggle();
    expect(turns[0]).toMatchObject({ language: 'it-IT', continuous: true });
    turns[0].result('', 'Ada');
    await tick();
    expect(el.textContent).toContain('Ada');
    expect(field.value).toBe('Ciao Eva!');
    turns[0].result('Ida');
    toggle();
    await tick();
    expect(field.value).toBe('Ciao Ida!');
    expect(field.selectionStart).toBe(8);
    expect(commit).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    expect(Reflect.get(target, tag === 'pdx-chat' ? 'draft' : 'value')).toBe(field.value);
});

it.each(['edit', 'replace', 'disabled', 'composition', 'readonly', 'veto', 'maxlength', 'beforeinput'])('leaves the draft alone after %s', async mode => {
    const { el, field, turns, toggle } = await setup();
    field.value = 'Draft';
    toggle();
    if (mode === 'edit') field.value = 'Typed';
    if (mode === 'replace') field.replaceWith(field.cloneNode());
    if (mode === 'disabled') field.disabled = true;
    if (mode === 'readonly') field.readOnly = true;
    if (mode === 'composition') field.dispatchEvent(new Event('compositionstart'));
    if (mode === 'veto') el.addEventListener('pdx-transcript', e => e.preventDefault());
    if (mode === 'beforeinput') field.addEventListener('beforeinput', e => e.preventDefault());
    if (mode === 'maxlength') field.maxLength = 6;
    turns[0].result('Late');
    turns[0].end();
    await tick();
    expect(field.value).toBe(mode === 'edit' ? 'Typed' : 'Draft');
});

it('does not request the microphone for an unavailable, readonly or password field', async () => {
    const { field, toggle, turns } = await setup('input');
    const input = field as HTMLInputElement;
    input.type = 'password';
    toggle();
    input.type = 'text';
    input.readOnly = true;
    toggle();
    input.remove();
    toggle();
    expect(turns).toHaveLength(0);
});

it('recovers after denial, cancels on Escape, prop changes and disposal', async () => {
    const { el, toggle, turns, field } = await setup();
    toggle();
    turns[0].fail('not-allowed');
    await tick();
    expect(el.textContent).toMatch(/microphone/i);
    toggle();
    el.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(turns[1].signal.aborted).toBe(true);
    await tick();
    toggle();
    el.disabled = true;
    await tick();
    expect(turns[2].signal.aborted).toBe(true);
    el.disabled = false;
    await tick();
    toggle();
    el.remove();
    expect(turns[3].signal.aborted).toBe(true);
    turns[3].result('Late');
    turns[3].end();
    await tick();
    expect(field.value).toBe('');
});
