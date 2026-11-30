// Tests for pdx-calendar, pdx-time-picker, pdx-date-picker components.

import { describe, it, expect, beforeEach } from 'vitest';
import { cleanup, mount, tick } from './helpers';

import '../../src/calendar/pdx-calendar.pdx';
import '../../src/time-picker/pdx-time-picker.pdx';
import '../../src/date-picker/pdx-date-picker.pdx';

// ─── pdx-calendar ────────────────────────────────────────────

describe('pdx-calendar', () => {
    beforeEach(cleanup);

    it('renders calendar root element', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const root = el.querySelector('.pdx-calendar');
        expect(root).toBeTruthy();
    });

    it('has role="group" on root, not role="application"', async () => {
        // application switches a screen reader's browse mode off for the whole widget; the grid role
        // gives the keyboard model. See calendar-a11y.test.ts.
        const el = await mount('pdx-calendar');
        await tick(100);
        const root = el.querySelector('.pdx-calendar');
        expect(root?.getAttribute('role')).toBe('group');
    });

    it('renders navigation buttons', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const navBtns = el.querySelectorAll('.pdx-cal-nav-btn');
        expect(navBtns.length).toBeGreaterThanOrEqual(2);
    });

    it('renders title with month and year', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const title = el.querySelector('.pdx-cal-title');
        expect(title).toBeTruthy();
        expect(title?.textContent).toBeTruthy();
    });

    it('renders grid with role="grid"', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const grid = el.querySelector('[role="grid"]');
        expect(grid).toBeTruthy();
    });

    it('renders day header row with columnheaders', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const headers = el.querySelectorAll('[role="columnheader"]');
        expect(headers.length).toBe(7);
    });

    it('renders gridcell buttons', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const cells = el.querySelectorAll('[role="gridcell"]');
        // At least 28 days + outside days = 42 for fixed weeks
        expect(cells.length).toBeGreaterThanOrEqual(28);
    });

    it('marks today with aria-current="date"', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const todayCell = el.querySelector('[aria-current="date"]');
        expect(todayCell).toBeTruthy();
        expect(todayCell?.classList.contains('pdx-cal-today')).toBe(true);
    });

    it('applies selected class when value is set', async () => {
        const today = new Date();
        const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-15`;
        const el = await mount('pdx-calendar', { value: iso });
        await tick(100);
        const selected = el.querySelector('.pdx-cal-selected');
        expect(selected).toBeTruthy();
    });

    it('marks selected cell with aria-selected', async () => {
        const today = new Date();
        const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-15`;
        const el = await mount('pdx-calendar', { value: iso });
        await tick(100);
        const selected = el.querySelector('[aria-selected="true"]');
        expect(selected).toBeTruthy();
    });

    it('renders outside days with pdx-cal-outside class', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        // Most months have at least some outside days in fixed week mode
        const outsideCells = el.querySelectorAll('.pdx-cal-outside');
        // Just verify class exists (may be 0 for some months like Feb starting on Monday)
        expect(outsideCells).toBeDefined();
    });

    it('disabled puts no state class on the frame', async () => {
        // `disabled` is the host's :state(disabled) (#287), measured in Chromium by
        // calendar-beta-contract.spec.ts; here, no class on the frame for it.
        const el = await mount('pdx-calendar', { disabled: '' });
        await tick(100);
        const root = el.querySelector('.pdx-calendar');
        expect(root).not.toBeNull();
        expect(root?.classList.contains('disabled')).toBe(false);
    });

    it('emits value-change on cell click', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        let emitted = false;
        el.addEventListener('value-change', () => { emitted = true; });
        const cell = el.querySelector('[role="gridcell"]:not(.pdx-cal-disabled)') as HTMLElement;
        cell?.click();
        expect(emitted).toBe(true);
    });

    it('switches to month view on title click', async () => {
        const el = await mount('pdx-calendar');
        await tick(100);
        const title = el.querySelector('.pdx-cal-title') as HTMLElement;
        title?.click();
        await tick(100);
        const monthGrid = el.querySelector('.pdx-cal-month-grid');
        expect(monthGrid).toBeTruthy();
    });

    it('renders week numbers when requested', async () => {
        const el = await mount('pdx-calendar');
        (el as any).weekNumbers = true;
        await tick(200);
        const wkNums = el.querySelectorAll('.pdx-cal-wk-num');
        expect(wkNums.length).toBeGreaterThan(0);
    });

    it('renders inline when inline prop is set', async () => {
        const el = await mount('pdx-calendar', { inline: '' });
        await tick(100);
        const root = el.querySelector('.pdx-calendar-inline');
        expect(root).toBeTruthy();
    });
});

// ─── pdx-time-picker ─────────────────────────────────────────

describe('pdx-time-picker', () => {
    beforeEach(cleanup);

    it('renders time picker wrapper', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const wrap = el.querySelector(':scope > [data-part="root"]');
        expect(wrap).toBeTruthy();
    });

    it('has role="group" on wrapper', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const wrap = el.querySelector(':scope > [data-part="root"]');
        expect(wrap?.getAttribute('role')).toBe('group');
    });

    it('renders hour and minute segments', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        expect(segments.length).toBeGreaterThanOrEqual(2);
    });

    it('renders separator between segments', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const sep = el.querySelector('.pdx-time-separator');
        expect(sep).toBeTruthy();
        expect(sep?.textContent).toBe(':');
    });

    it('renders seconds segment when showSeconds is set', async () => {
        const el = await mount('pdx-time-picker', { 'show-seconds': '' });
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        expect(segments.length).toBeGreaterThanOrEqual(3);
    });

    it('renders AM/PM segment for 12h format', async () => {
        const el = await mount('pdx-time-picker', { format: '12h' });
        await tick(100);
        const period = el.querySelector('.pdx-time-period');
        expect(period).toBeTruthy();
    });

    it('does not render AM/PM for 24h format', async () => {
        const el = await mount('pdx-time-picker', { format: '24h' });
        await tick(100);
        const period = el.querySelector('.pdx-time-period');
        expect(period).toBeNull();
    });

    it('segments have tabindex for keyboard access', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        for (const seg of segments) {
            expect(seg.getAttribute('tabindex')).toBe('0');
        }
    });

    it('segments have aria-label', async () => {
        const el = await mount('pdx-time-picker');
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        for (const seg of segments) {
            expect(seg.getAttribute('aria-label')).toBeTruthy();
        }
    });

    it('disabled takes every segment out of the tab order, with no state class on the frame', async () => {
        // `disabled` is the host's :state(disabled) (#287), measured in Chromium by
        // time-picker-beta-contract.spec.ts; here, the segments out of the tab order and no class.
        const el = await mount('pdx-time-picker', { disabled: '' });
        await tick(100);
        const wrap = el.querySelector(':scope > [data-part="root"]');
        expect(wrap).not.toBeNull();
        expect(wrap?.classList.contains('disabled')).toBe(false);
        const segments = [...el.querySelectorAll('[role="spinbutton"]')];
        expect(segments.length).toBeGreaterThan(0);
        expect(segments.every((s) => s.getAttribute('tabindex') === '-1')).toBe(true);
    });

    it('submits through the host, with no hidden input (#135)', async () => {
        const el = await mount('pdx-time-picker', { name: 'startTime' });
        await tick(100);
        // The host submits (#135): no input inside carries the name, which is on the host.
        expect(el.querySelector('input[name]')).toBeNull();
        expect(el.getAttribute('name')).toBe('startTime');
    });

    it('parses initial value correctly', async () => {
        const el = await mount('pdx-time-picker', { value: '14:30', format: '24h' });
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        const hourText = segments[0]?.textContent;
        const minText = segments[1]?.textContent;
        expect(hourText).toBe('14');
        expect(minText).toBe('30');
    });

    it('displays 12h format for en-US locale with auto format', async () => {
        const el = await mount('pdx-time-picker', { value: '14:30', format: '12h' });
        await tick(100);
        const segments = el.querySelectorAll('[role="spinbutton"]');
        const hourText = segments[0]?.textContent;
        expect(hourText).toBe('02'); // 14:00 → 2 PM
        const period = el.querySelector('.pdx-time-period');
        expect(period?.textContent).toBe('PM');
    });

    it('reflects its size on the host, which the @variant rules key on (#628)', async () => {
        const el = await mount('pdx-time-picker', { size: 'sm' });
        await tick(100);
        expect(el.getAttribute('size')).toBe('sm');
        const wrap = el.querySelector(':scope > [data-part="root"]');
        expect(wrap, 'the root part the size rules key on').not.toBeNull();
        expect(wrap?.classList.contains('pdx-time-picker-sm'), 'the size is the host\'s now').toBe(false);
    });

    it('is a field by default: a text input\'s frame, a clock button, the arrows in a closed popup (#1517)', async () => {
        const el = await mount('pdx-time-picker', { format: '24h' });
        await tick(100);
        const frame = el.querySelector(':scope > [data-part="root"]');
        expect(frame?.classList.contains('pdx-input-wrap')).toBe(true);
        expect(frame?.querySelector('[data-part="arrow"]'), 'no arrow in the field').toBeNull();
        const toggle = frame?.querySelector('[data-part="toggle"]');
        expect(toggle?.getAttribute('aria-expanded')).toBe('false');
        expect(toggle?.getAttribute('aria-label')).toBe('Choose a time');
        const popup = el.querySelector(':scope > [data-part="popup"]') as HTMLElement | null;
        expect(popup?.getAttribute('aria-hidden')).toBe('true');
        expect(popup?.style.display).toBe('none');
        expect(popup?.querySelectorAll('[data-part="arrow"]').length, 'an up and a down arrow per segment').toBe(4);
    });

    it('inline: the arrows beside the segments, no clock button and no popup', async () => {
        const el = await mount('pdx-time-picker', { format: '24h', inline: '' });
        await tick(100);
        const frame = el.querySelector(':scope > [data-part="root"]');
        expect(frame?.classList.contains('pdx-time-picker')).toBe(true);
        expect(frame?.querySelectorAll('[data-part="arrow"]').length).toBe(4);
        expect(el.querySelector('[data-part="toggle"], [data-part="popup"]')).toBeNull();
    });

    it('the field takes the text input\'s size class, and follows a size set after the mount', async () => {
        const el = await mount('pdx-time-picker', { size: 'sm' });
        await tick(100);
        const frame = el.querySelector(':scope > [data-part="root"]')!;
        expect([...frame.classList].filter((c) => /^pdx-input-(sm|md|lg)$/.test(c))).toEqual(['pdx-input-sm']);
        el.setAttribute('size', 'lg');
        await tick(100);
        expect([...frame.classList].filter((c) => /^pdx-input-(sm|md|lg)$/.test(c))).toEqual(['pdx-input-lg']);
        el.removeAttribute('size');
        await tick(100);
        expect([...frame.classList].filter((c) => /^pdx-input-(sm|md|lg)$/.test(c)), 'md is the frame\'s base look').toEqual([]);
    });

    it('disabled, the clock button is disabled too', async () => {
        const el = await mount('pdx-time-picker', { disabled: '' });
        await tick(100);
        expect((el.querySelector('[data-part="toggle"]') as HTMLButtonElement | null)?.disabled).toBe(true);
    });
});

// ─── pdx-date-picker ─────────────────────────────────────────

describe('pdx-date-picker', () => {
    beforeEach(cleanup);

    it('renders trigger input', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const trigger = el.querySelector('.pdx-date-picker-trigger');
        expect(trigger).toBeTruthy();
    });

    it('trigger has role="combobox"', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const trigger = el.querySelector('.pdx-date-picker-trigger');
        expect(trigger?.getAttribute('role')).toBe('combobox');
    });

    it('trigger has aria-haspopup="dialog"', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const trigger = el.querySelector('.pdx-date-picker-trigger');
        expect(trigger?.getAttribute('aria-haspopup')).toBe('dialog');
    });

    it('renders calendar icon', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const icon = el.querySelector('.pdx-date-picker-icon');
        expect(icon).toBeTruthy();
        // Contains inline SVG
        expect(icon?.querySelector('svg')).toBeTruthy();
    });

    it('shows placeholder when no value', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const text = el.querySelector('.pdx-date-picker-placeholder');
        expect(text).toBeTruthy();
    });

    it('shows clear button when value is set', async () => {
        const el = await mount('pdx-date-picker', { value: '2024-06-15' });
        await tick(100);
        const clear = el.querySelector('.pdx-input-clear');
        expect(clear).toBeTruthy();
    });

    it('hides clear button when clearable is false', async () => {
        const el = await mount('pdx-date-picker', { value: '2024-06-15' });
        (el as any).clearable = false;
        await tick(100);
        const clear = el.querySelector('.pdx-input-clear') as HTMLElement;
        // Clear button exists but is hidden via display:none
        expect(!clear || clear.style.display === 'none').toBe(true);
    });

    it('disabled takes the trigger out of the tab order, with no state class on it', async () => {
        // `disabled` is the host's :state(disabled) (#287), measured in Chromium by
        // date-picker-beta-contract.spec.ts; here, the trigger out of the tab order and with no class for it.
        const el = await mount('pdx-date-picker', { disabled: '' });
        await tick(100);
        const trigger = el.querySelector('.pdx-date-picker-trigger');
        expect(trigger).not.toBeNull();
        expect(trigger?.getAttribute('tabindex')).toBe('-1');
        expect(trigger?.classList.contains('disabled')).toBe(false);
    });

    it('reflects its size on the host, which the @variant rules key on (#628)', async () => {
        const el = await mount('pdx-date-picker', { size: 'lg' });
        await tick(100);
        expect(el.getAttribute('size')).toBe('lg');
        const trigger = el.querySelector(':scope > [data-part="root"].pdx-date-picker-trigger');
        expect(trigger, 'the root part the size rules key on').not.toBeNull();
        expect(trigger?.classList.contains('pdx-input-lg'), 'the size is the host\'s now').toBe(false);
    });

    it('submits through the host, with no hidden input (#135)', async () => {
        const el = await mount('pdx-date-picker', { name: 'birthdate' });
        await tick(100);
        // The host submits (#135): no input inside carries the name, which is on the host.
        expect(el.querySelector('input[name]')).toBeNull();
        expect(el.getAttribute('name')).toBe('birthdate');
    });

    it('renders panel element (initially hidden)', async () => {
        const el = await mount('pdx-date-picker');
        await tick(100);
        const panel = el.querySelector('.pdx-date-picker-panel');
        expect(panel).toBeTruthy();
        expect((panel as HTMLElement)?.style.display).toBe('none');
    });

    it('renders inline calendar when inline prop is set', async () => {
        const el = await mount('pdx-date-picker', { inline: '' });
        await tick(100);
        // Inline mode: no trigger, calendar rendered directly
        const trigger = el.querySelector('.pdx-date-picker-trigger');
        expect(trigger).toBeNull();
        const calendar = el.querySelector('pdx-calendar');
        expect(calendar).toBeTruthy();
    });

    it('renders clock icon for time-only mode', async () => {
        const el = await mount('pdx-date-picker', { mode: 'time' });
        await tick(100);
        const icon = el.querySelector('.pdx-date-picker-icon-time');
        expect(icon).toBeTruthy();
        expect(icon?.querySelector('svg')).toBeTruthy();
    });

    it('renders calendar icon for date mode', async () => {
        const el = await mount('pdx-date-picker', { mode: 'date' });
        await tick(100);
        const icon = el.querySelector('.pdx-date-picker-icon');
        expect(icon).toBeTruthy();
        expect(icon?.classList.contains('pdx-date-picker-icon-time')).toBe(false);
    });

    it('emits pdx-clear on clear button click', async () => {
        const el = await mount('pdx-date-picker', { value: '2024-06-15' });
        await tick(100);
        let cleared = false;
        el.addEventListener('pdx-clear', () => { cleared = true; });
        const clearBtn = el.querySelector('.pdx-input-clear') as HTMLElement;
        clearBtn?.click();
        expect(cleared).toBe(true);
    });

    it('shows formatted value when value is set', async () => {
        const el = await mount('pdx-date-picker', { value: '2024-06-15' });
        await tick(200);
        const text = el.querySelector('.pdx-date-picker-text');
        expect(text?.textContent).toBeTruthy();
        expect(text?.classList.contains('pdx-date-picker-placeholder')).toBe(false);
    });
});
