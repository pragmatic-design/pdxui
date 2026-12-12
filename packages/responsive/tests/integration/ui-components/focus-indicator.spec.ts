/**
 * Focus indicator: every element Tab reaches shows its focus, in every theme and both schemes (#1912).
 *
 * What is measured is WCAG 2.4.13's Focus Appearance, which holds whatever draws the indicator: an
 * outline, a shadow, a border, a background. The element is photographed focused, then blurred, over
 * the same clip. A pixel counts when its colour in the two shots differs by at least 3:1, and an
 * anti-aliased edge pixel for the share of it the indicator covers (`indicatorArea`). The pixels that
 * count must add up to a 2 CSS px perimeter of the element (`requiredArea`). A translucent halo fails it: at
 * 40 % alpha the ring is 1.25:1 against the page it sits on, in neutral's dark scheme.
 *
 * One scenario per component (its keyboard scenario when it has one, else its first), up to
 * MAX_STOPS tab stops inside the visible scenario. The page is loaded once and re-themed in place
 * for each of the 13 themes × 2 schemes, with transitions off: a focus ring that animates in would
 * be photographed half-drawn.
 */
import { writeFileSync } from 'node:fs';
import { test, expect, type Page } from './contracts/fixture';
import { goToScenario, applyTheme } from './contracts/measure';
import { freezeAnimations } from './contracts/assertions';
import { manifests, scenarioPage } from './contracts/generated/manifests';
import { THEMES } from '../../manifests/_themes';

/** Tab stops measured per scenario: enough for a component's own controls, bounded for time. */
const MAX_STOPS = 6;
/** WCAG 2.4.13: the indicator against the same pixels unfocused. */
const MIN_CONTRAST = 3;
/** Room around the element for an outline drawn outside it: width plus offset, and spare. */
const MARGIN = 8;

type Rect = { x: number; y: number; w: number; h: number };
/**
 * A tab stop: the element, and the visible scenario it sits in. The shots cover the whole scenario,
 * because the indicator is not always drawn on the focused element: a text field's is its frame, an
 * editor's its border round the toolbar too.
 */
interface Stop extends Rect { desc: string; radius: number; section: Rect }

/**
 * WCAG 2.4.13's minimum area: a 2 CSS px thick perimeter of the element as it is drawn. A rounded
 * corner shortens the perimeter by (8 − 2π)·r over four corners; the 16 px are the corners a 2 px ring
 * drawn just inside the edge does not cover.
 */
function requiredArea(stop: Stop): number {
    const r = Math.min(stop.radius, stop.w / 2, stop.h / 2);
    const perimeter = 2 * (stop.w + stop.h) - (8 - 2 * Math.PI) * r;
    return Math.max(1, Math.round(2 * perimeter - 16));
}

/**
 * Move focus to the first tab stop of the visible scenario: a sentinel before it, focused, then Tab.
 * With a modal open the sentinel goes inside the last one, which is the one on top: a keyboard user
 * never leaves it, and a Tab from outside would land on a control the modal covers.
 */
async function focusFirst(page: Page): Promise<boolean> {
    const ok = await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
        const section = document.querySelector('section[data-scenario]:not([hidden])');
        if (!section) return false;
        const modals = [...section.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter((m) => m.getClientRects().length > 0);
        const s = document.createElement('span');
        s.tabIndex = -1;
        s.dataset.focusSentinel = '';
        (modals.at(-1) ?? section).prepend(s);
        s.focus();
        return true;
    });
    if (!ok) return false;
    await page.keyboard.press('Tab');
    await page.evaluate(() => document.querySelector('[data-focus-sentinel]')?.remove());
    return true;
}

/**
 * The focused element, if it is inside the visible scenario and not met before: scrolled into view,
 * remembered for blur and refocus, and described. A visually hidden control (a native checkbox under
 * its drawn box) is measured on the nearest ancestor with a box of its own.
 */
function currentStop(page: Page): Promise<Stop | null> {
    return page.evaluate(() => {
        const w = window as unknown as { __focusSeen?: Set<Element>; __focusEl?: HTMLElement };
        w.__focusSeen ??= new Set();
        const el = document.activeElement as HTMLElement | null;
        const section = document.querySelector('section[data-scenario]:not([hidden])');
        if (!el || !section || !section.contains(el) || w.__focusSeen.has(el)) return null;
        w.__focusSeen.add(el);
        w.__focusEl = el;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        let box: Element = el;
        let r = el.getBoundingClientRect();
        // Only a control with no visible box (a native input clipped to 1 px under the box it draws):
        // a thin one that is seen, a splitter's 6 px gutter, is measured as itself.
        while ((r.width <= 2 || r.height <= 2) && box.parentElement && box.parentElement !== section) {
            box = box.parentElement;
            r = box.getBoundingClientRect();
        }
        // A control that draws no outline of its own is ringed by an ancestor (a field's frame round its
        // input, a host round a viewport it clips, with :focus-within or :has): the ring is measured on
        // that ancestor, its area from its perimeter and its shots wide enough to hold it.
        const drawsOutline = (n: Element) => { const o = getComputedStyle(n); return o.outlineStyle !== 'none' && parseFloat(o.outlineWidth) > 0; };
        if (!drawsOutline(el)) {
            for (let n = el.parentElement; n && n !== section; n = n.parentElement) {
                if (!drawsOutline(n)) continue;
                box = n;
                r = n.getBoundingClientRect();
                break;
            }
        }
        const name = el.getAttribute('aria-label') || el.getAttribute('data-test') || (el.textContent ?? '').trim().slice(0, 24);
        const host = el.closest('[data-test]')?.getAttribute('data-test');
        // What draws the ring, where, and the first ancestor that clips what it draws outside itself,
        // with its box: the things a failure is usually about.
        const tag = (n: Element) => `<${n.tagName.toLowerCase()}${typeof n.className === 'string' && n.className ? '.' + n.className.split(' ')[0] : ''}>`;
        const at = (q: DOMRect) => `${Math.round(q.x)},${Math.round(q.y)} ${Math.round(q.width)}x${Math.round(q.height)}`;
        const cs = getComputedStyle(box);
        let clipper = '';
        for (let n = box.parentElement; n && n !== section; n = n.parentElement) {
            const o = getComputedStyle(n);
            if (o.overflowX !== 'visible' || o.overflowY !== 'visible') { clipper = ` clipped by ${tag(n)} ${at(n.getBoundingClientRect())}`; break; }
        }
        const draws = `${box !== el ? `ringed by ${tag(box)} ` : ''}outline ${cs.outlineStyle} ${cs.outlineWidth} @${cs.outlineOffset} ${at(r)}${clipper}`;
        const s = section.getBoundingClientRect();
        return {
            desc: `<${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}> "${name}"${host ? ` in ${host}` : ''} [${draws}]`,
            x: r.x, y: r.y, w: r.width, h: r.height,
            radius: parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0,
            section: { x: s.x, y: s.y, w: s.width, h: s.height },
        };
    });
}

/** The clip of a stop's shots: its scenario and the element with room round it, inside the viewport. */
function clipOf(stop: Stop, vw: number, vh: number) {
    const x = Math.max(0, Math.floor(Math.min(stop.section.x, stop.x - MARGIN)));
    const y = Math.max(0, Math.floor(Math.min(stop.section.y, stop.y - MARGIN)));
    const right = Math.min(vw, Math.ceil(Math.max(stop.section.x + stop.section.w, stop.x + stop.w + MARGIN)));
    const bottom = Math.min(vh, Math.ceil(Math.max(stop.section.y + stop.section.h, stop.y + stop.h + MARGIN)));
    return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

/**
 * Take the focus off the stop, for the unfocused shot. A blur, unless something gives the focus
 * straight back (a dialog's or a palette's focus trap): then the focus is parked on a sentinel inside
 * the trapping container, out of sight, so the trap keeps it. Without that, the "unfocused" shot of
 * a button in a dialog is the focused one again, and its indicator measures nothing.
 * Returns null, or why the focus could not be taken off.
 */
function unfocus(page: Page): Promise<string | null> {
    return page.evaluate(() => {
        const el = (window as unknown as { __focusEl: HTMLElement }).__focusEl;
        el.blur();
        if (document.activeElement !== el) return null;
        const box = el.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') ?? el.parentElement ?? document.body;
        const s = document.createElement('span');
        s.tabIndex = -1;
        s.dataset.focusSentinel = '';
        s.style.cssText = 'position: fixed; left: -10000px; top: 0; width: 1px; height: 1px; outline: none;';
        box.append(s);
        s.focus({ preventScroll: true });
        return document.activeElement === s ? null : 'the focus came back to it on blur';
    });
}

/** Give the focus back to the stop, and drop a sentinel `unfocus` may have parked it on. */
function refocus(page: Page): Promise<void> {
    return page.evaluate(() => {
        (window as unknown as { __focusEl: HTMLElement }).__focusEl.focus({ preventScroll: true });
        document.querySelector('[data-focus-sentinel]')?.remove();
    });
}

/** The area, in pixels, of what changed on focus by at least MIN_CONTRAST. */
function indicatorArea(page: Page, focused: Buffer, unfocused: Buffer): Promise<number> {
    return page.evaluate(async ({ a, b, min }) => {
        const read = async (b64: string) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + b64;
            await img.decode();
            const cv = document.createElement('canvas');
            cv.width = img.naturalWidth;
            cv.height = img.naturalHeight;
            const ctx = cv.getContext('2d', { willReadFrequently: true })!;
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, cv.width, cv.height).data;
        };
        const [fa, fb] = await Promise.all([read(a), read(b)]);
        const lin = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
        const lumOf = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        const ratio = (x: number, y: number) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        const len = Math.min(fa.length, fb.length);

        // The indicator's colour: the commonest focused colour among the pixels that changed.
        const counts = new Map<number, number>();
        for (let i = 0; i < len; i += 4) {
            if (fa[i] === fb[i] && fa[i + 1] === fb[i + 1] && fa[i + 2] === fb[i + 2]) continue;
            const key = (fa[i] << 16) | (fa[i + 1] << 8) | fa[i + 2];
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        if (counts.size === 0) return 0;
        const key = [...counts.entries()].sort((p, q) => q[1] - p[1])[0][0];
        const ring = [(key >> 16) & 255, (key >> 8) & 255, key & 255];
        const ringLum = lumOf(ring[0], ring[1], ring[2]);

        // A pixel at 3:1 counts whole. An anti-aliased edge pixel of the indicator — the curve of a
        // rounded ring, which the indicator only partly covers — counts for the share it covers, when
        // the indicator's colour itself reaches 3:1 there: the area is the indicator's, not the
        // rasteriser's. Counted whole, a compliant 2 px ring round a pill measured 664 of 691 px, its
        // straight sides at 3.40:1 and 182 curve pixels partly covered. A translucent halo still
        // counts nothing: its colour is under 3:1 everywhere it is drawn.
        let area = 0;
        for (let i = 0; i < len; i += 4) {
            const f = [fa[i], fa[i + 1], fa[i + 2]];
            const u = [fb[i], fb[i + 1], fb[i + 2]];
            if (ratio(lumOf(f[0], f[1], f[2]), lumOf(u[0], u[1], u[2])) >= min) { area += 1; continue; }
            if (ratio(ringLum, lumOf(u[0], u[1], u[2])) < min) continue;
            const d = [0, 1, 2].map((c) => ring[c] - u[c]);
            const norm = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
            if (norm === 0) continue;
            const coverage = ((f[0] - u[0]) * d[0] + (f[1] - u[1]) * d[1] + (f[2] - u[2]) * d[2]) / norm;
            area += Math.min(1, Math.max(0, coverage));
        }
        return Math.round(area);
    }, { a: focused.toString('base64'), b: unfocused.toString('base64'), min: MIN_CONTRAST });
}

for (const m of manifests) {
    const scenarioId = (Array.isArray(m.keyboard) ? m.keyboard[0]?.scenario : m.keyboard?.scenario) ?? m.scenarios[0]?.id;
    if (!scenarioId || !scenarioPage[scenarioId]) continue;
    const themes = m.themes ?? THEMES;

    test.describe(`focus indicator: ${m.name} (${scenarioId})`, () => {
        let shared: Page;
        test.beforeAll(async ({ sharedContext }) => {
            shared = await sharedContext.newPage();
            await goToScenario(shared, scenarioId, themes[0], { page: scenarioPage[scenarioId], scheme: 'light' });
            await freezeAnimations(shared);
        });
        test.afterAll(async () => { await shared?.close(); });

        for (const theme of themes) {
            for (const scheme of ['light', 'dark'] as const) {
                test(`focus indicator: ${m.name} [${theme} · ${scheme}]`, async () => {
                    const page = shared;
                    await applyTheme(page, theme, scheme);
                    // The page is reused: prove the re-theme happened, or 26 runs measure one theme.
                    expect(await page.evaluate(() => [document.documentElement.getAttribute('pdx-theme'), document.documentElement.getAttribute('pdx-scheme')]))
                        .toEqual([theme, scheme]);
                    await page.evaluate(() => { (window as unknown as { __focusSeen?: Set<Element> }).__focusSeen = new Set(); });
                    const { width: vw, height: vh } = page.viewportSize()!;

                    const failures: string[] = [];
                    if (!(await focusFirst(page))) return;
                    for (let i = 0; i < MAX_STOPS; i++) {
                        const stop = await currentStop(page);
                        if (!stop) break;
                        const clip = clipOf(stop, vw, vh);
                        const shot = () => page.screenshot({ clip, scale: 'css', animations: 'disabled', caret: 'hide' });
                        const focused = await shot();
                        const stuck = await unfocus(page);
                        if (stuck) {
                            failures.push(`${stop.desc}: ${stuck}`);
                            await refocus(page);
                            await page.keyboard.press('Tab');
                            continue;
                        }
                        const unfocused = await shot();
                        await refocus(page);
                        const changed = await indicatorArea(page, focused, unfocused);
                        const required = requiredArea(stop);
                        if (changed < required) {
                            failures.push(`${stop.desc}: ${changed} of ${required} px changed at ${MIN_CONTRAST}:1`);
                            // The two shots, so a failure can be looked at rather than guessed at.
                            for (const [name, body] of [['focused', focused], ['unfocused', unfocused]] as const) {
                                const path = test.info().outputPath(`stop-${i + 1}-${name}.png`);
                                writeFileSync(path, body);
                                await test.info().attach(`stop ${i + 1} ${name}`, { path, contentType: 'image/png' });
                            }
                        }
                        await page.keyboard.press('Tab');
                    }
                    expect(failures, `${m.name} in ${theme}/${scheme}: a focus indicator under WCAG 2.4.13`).toEqual([]);
                });
            }
        }
    });
}
