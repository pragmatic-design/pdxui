import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';
import '../../src/alert-dialog/pdx-alert-dialog.pdx';

// Open is the model `open` (#288). The state it draws, the host's :state(open), is measured in Chromium
// (responsive/…/alert-dialog-beta-contract.spec.ts): happy-dom has no custom states.
describe('pdx-alert-dialog', () => {
    beforeEach(cleanup);

    it('renders with backdrop hidden by default', async () => {
        const el = await mount('pdx-alert-dialog') as any;
        const backdrop = el.querySelector('.pdx-dialog-backdrop');
        expect(backdrop).toBeTruthy();
        expect(el.isOpen).toBe(false);
        expect(backdrop?.hasAttribute('data-open')).toBe(false);
    });

    it('opens when open prop set to true', async () => {
        const el = await mount('pdx-alert-dialog') as any;
        el.open = true;
        await tick(50);
        expect(el.isOpen).toBe(true);
    });

    it('has role="alertdialog"', async () => {
        const el = await mount('pdx-alert-dialog');
        const panel = el.querySelector('.pdx-dialog-panel');
        expect(panel?.getAttribute('role')).toBe('alertdialog');
    });

    it('emits pdx-confirm when confirm button clicked', async () => {
        const el = await mount('pdx-alert-dialog');
        (el as any).open = true;
        await tick(50);

        let confirmed = false;
        el.addEventListener('pdx-confirm', () => { confirmed = true; });

        const confirmBtn = el.querySelector('.pdx-alert-confirm') as HTMLElement;
        confirmBtn?.click();
        await tick();
        expect(confirmed).toBe(true);
    });

    it('emits pdx-cancel when cancel button clicked', async () => {
        const el = await mount('pdx-alert-dialog');
        (el as any).open = true;
        await tick(50);

        let cancelled = false;
        el.addEventListener('pdx-cancel', () => { cancelled = true; });

        const cancelBtn = el.querySelector('.pdx-alert-cancel') as HTMLElement;
        cancelBtn?.click();
        await tick();
        expect(cancelled).toBe(true);
    });

    // #1920: Escape is Cancel by default — the one popup of nineteen that Escape left open. Focus
    // already starts on Cancel, so Escape takes the safe path: the same event and result.
    it('Escape cancels by default: pdx-cancel, closed, open-change false, focus back on the trigger', async () => {
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();
        const el = await mount('pdx-alert-dialog') as any;
        const events: string[] = [];
        el.addEventListener('pdx-cancel', () => events.push('cancel'));
        el.addEventListener('pdx-confirm', () => events.push('confirm'));
        el.addEventListener('open-change', (e: CustomEvent) => events.push(`open-change:${e.detail.value}`));
        el.open = true;
        await tick(50);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await tick(50);

        expect(events).toEqual(['open-change:false', 'cancel']);
        expect(el.isOpen).toBe(false);
        expect(document.activeElement).toBe(trigger);
    });

    it('the control: close-on-escape="false" keeps Escape from closing it', async () => {
        const el = await mount('pdx-alert-dialog', { 'close-on-escape': 'false' }) as any;
        let cancelled = false;
        el.addEventListener('pdx-cancel', () => { cancelled = true; });
        el.open = true;
        await tick(50);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await tick(50);

        expect(cancelled).toBe(false);
        expect(el.isOpen).toBe(true);
    });

    it('danger variant applies pdx-danger class', async () => {
        const el = await mount('pdx-alert-dialog', { variant: 'danger' });
        (el as any).open = true;
        await tick(50);
        const confirmBtn = el.querySelector('.pdx-alert-confirm');
        expect(confirmBtn?.className).toContain('pdx-danger');
    });
});

// Reopening type-to-confirm starts from an empty field, and the message is the dialog's
// description. (The focus half is measured in Chromium, site
// modal-focus.spec.ts: a click moving focus is a browser behaviour happy-dom does not have.)
describe('pdx-alert-dialog reopened, and described', () => {
    beforeEach(cleanup);

    it('type-to-confirm: reopened after a confirm, the field is empty and confirm is disabled', async () => {
        const el = await mount('pdx-alert-dialog', { 'confirm-text': 'DELETE' }) as HTMLElement & { open: boolean };
        el.open = true;
        await tick(50);
        const input = () => el.querySelector('.pdx-alert-type-input') as HTMLInputElement;
        const confirmBtn = () => el.querySelector('.pdx-alert-confirm') as HTMLButtonElement;
        input().value = 'DELETE';
        input().dispatchEvent(new Event('input', { bubbles: true }));
        await tick();
        expect(confirmBtn().disabled, 'typing the text did not enable confirm').toBe(false);
        confirmBtn().click();
        await tick(50);

        el.open = true;
        await tick(50);
        expect(input().value, 'the field kept the text of the last time').toBe('');
        expect(confirmBtn().disabled).toBe(true);
    });

    it('the panel\'s aria-describedby resolves to the message', async () => {
        const el = await mount('pdx-alert-dialog', { title: 'Delete it?', message: 'This cannot be undone.' });
        const panel = el.querySelector('.pdx-dialog-panel')!;
        const id = panel.getAttribute('aria-describedby');
        expect(id, 'the panel has no aria-describedby').toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toBe('This cannot be undone.');
    });

    it('the control: no message, no aria-describedby pointing at nothing', async () => {
        const el = await mount('pdx-alert-dialog', { title: 'Delete it?' });
        expect(el.querySelector('.pdx-dialog-panel')!.hasAttribute('aria-describedby')).toBe(false);
    });

    it('two dialogs describe themselves with ids of their own', async () => {
        document.body.innerHTML = `
            <pdx-alert-dialog title="A" message="first"></pdx-alert-dialog>
            <pdx-alert-dialog title="B" message="second"></pdx-alert-dialog>`;
        await tick(50);
        const texts = [...document.querySelectorAll('.pdx-dialog-panel')]
            .map((p) => document.getElementById(p.getAttribute('aria-describedby')!)?.textContent);
        expect(texts).toEqual(['first', 'second']);
    });
});
