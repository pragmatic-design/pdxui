/**
 * DIMENSION 4 — Keyboard / WAI-ARIA, data-driven from the manifests.
 *
 * It runs a deterministic key sequence (page.keyboard.press, no timing) and
 * checks focus, ARIA attributes, the focus trap, the events emitted (expectEvent), the element
 * pointed at by aria-activedescendant (expectActiveDescendant) and the move or resize of an
 * element (expectGeometryChange). After the last step, with `trapContainer`, it checks
 * that Tab and Shift+Tab do not take the focus out of the container.
 * A field of KeyStep or of KeyboardSpec that the runner does not read fails the first two tests:
 * HANDLED_STEP_FIELDS, HANDLED_SPEC_FIELDS.
 *
 * Theme-independent → run on 'neutral'.
 */
import { test, expect } from './contracts/fixture';
import { goToScenario } from './contracts/measure';
import { settle } from './contracts/assertions';
import { expectActiveDescendant } from './contracts/active-descendant';
import { manifests as componentManifests, blockManifests, scenarioPage } from './contracts/generated/manifests';
import type { KeyboardSpec } from '../../manifests/_types';

// The library's components, and the blocks `pdx add` copies (#1683).
const manifests = [...componentManifests, ...blockManifests];

/** A manifest's sequences: one, or several when one scenario cannot hold them all (#1869). */
function keyboardSpecs(m: (typeof manifests)[number]): KeyboardSpec[] {
    if (!m.keyboard) return [];
    return Array.isArray(m.keyboard) ? m.keyboard : [m.keyboard];
}

/** How many times the trap check presses Tab, then Shift+Tab: more than any trapped panel's tab stops. */
const TRAP_PRESSES = 10;

/**
 * The KeyStep fields this runner checks, and the only ones a manifest may write. A field added to
 * the type and not to the runner costs nothing: a step that writes a field no one reads passes
 * whatever the component does. The first test below fails on a field that is not in this list.
 */
const HANDLED_STEP_FIELDS = new Set<string>(['key', 'expectFocus', 'expectFocusWithin', 'expectAttr', 'expectEvent', 'expectActiveDescendant', 'expectGeometryChange']);

type Box = { x: number; y: number; width: number; height: number };

/** The first element `selector` matches, as a rect; the step fails if it matches nothing. */
async function boxOf(page: any, selector: string): Promise<Box> {
    return page.evaluate((sel: string) => {
        const el = document.querySelector(sel);
        if (!el) throw new Error(`expectGeometryChange: ${sel} matches nothing`);
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, selector);
}

test('keyboard: every step field a manifest writes is one this runner checks', () => {
    const unread: string[] = [];
    for (const m of manifests) {
        for (const k of keyboardSpecs(m)) {
            for (const [i, step] of (k.steps ?? []).entries()) {
                for (const field of Object.keys(step)) {
                    if (!HANDLED_STEP_FIELDS.has(field)) unread.push(`${m.name} (${k.scenario}) step ${i + 1}: ${field}`);
                }
            }
        }
    }
    expect(unread).toEqual([]);
});

/**
 * The KeyboardSpec fields this runner reads, and the only ones a manifest may write — the same
 * guard one level up: a spec field the runner does not read is a promise nothing keeps.
 */
const HANDLED_SPEC_FIELDS = new Set<string>(['scenario', 'initialFocus', 'steps', 'trapContainer', 'tabReachesAll']);

test('keyboard: every spec field a manifest writes is one this runner reads', () => {
    const unread: string[] = [];
    for (const m of manifests) {
        for (const k of keyboardSpecs(m)) {
            for (const field of Object.keys(k)) {
                if (!HANDLED_SPEC_FIELDS.has(field)) unread.push(`${m.name} (${k.scenario}): ${field}`);
            }
        }
    }
    expect(unread).toEqual([]);
});

async function focusMatches(page: any, selector: string): Promise<boolean> {
    return page.evaluate((sel: string) => {
        const a = document.activeElement;
        return !!a && a.matches(sel);
    }, selector);
}

async function focusWithin(page: any, container: string): Promise<boolean> {
    return page.evaluate((sel: string) => {
        const c = document.querySelector(sel);
        return !!c && !!document.activeElement && c.contains(document.activeElement);
    }, container);
}

/** Whether the focus is inside `container`, and what holds it, for the trap check's message. */
async function focusProbe(page: any, container: string): Promise<{ inside: boolean; focused: string }> {
    return page.evaluate((sel: string) => {
        const c = document.querySelector(sel);
        const a = document.activeElement;
        const focused = a ? a.outerHTML.slice(0, 120) : 'nothing';
        return { inside: !!c && !!a && c.contains(a), focused };
    }, container);
}

for (const m of manifests) {
    for (const [n, k] of keyboardSpecs(m).entries()) {
        const pageSlug = scenarioPage[k.scenario];
        const steps = k.steps ?? [];

        // The first sequence keeps the name it always had; the others are named by their scenario.
        test(n === 0 ? `keyboard: ${m.name}` : `keyboard: ${m.name} (${k.scenario})`, async ({ page }) => {
            await goToScenario(page, k.scenario, 'neutral', { page: pageSlug });
            // Settle: the components with a focusGroup (radio-group/segmented) set the roving
            // tabindex in a rAF after the mount; without the wait the first Tab finds no focusable.
            await settle(page);
            if (k.initialFocus) await page.locator(k.initialFocus).first().focus();

            for (const [i, step] of steps.entries()) {
                // A counter on the element, installed before the key and removed after the read, so the
                // listeners of earlier steps do not add up.
                if (step.expectEvent) {
                    await page.evaluate(({ selector, name }) => {
                        const target = document.querySelector(selector);
                        if (!target) throw new Error(`expectEvent: ${selector} matches nothing`);
                        const probe = { n: 0, off: () => {} };
                        const count = () => { probe.n++; };
                        target.addEventListener(name, count);
                        probe.off = () => target.removeEventListener(name, count);
                        (window as unknown as { __pdxKeyProbe: typeof probe }).__pdxKeyProbe = probe;
                    }, step.expectEvent);
                }
                // The rect before the key, compared after it: the element must have moved or resized.
                const before = step.expectGeometryChange ? await boxOf(page, step.expectGeometryChange) : null;
                await page.keyboard.press(step.key);
                await settle(page);
                const at = `after step ${i + 1} (${step.key})`;

                if (step.expectGeometryChange && before) {
                    const after = await boxOf(page, step.expectGeometryChange);
                    const moved = (['x', 'y', 'width', 'height'] as const).some((k) => Math.abs(after[k] - before[k]) > 0.5);
                    expect(moved, `${at}: ${step.expectGeometryChange} did not move or resize — before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`).toBe(true);
                }

                if (step.expectEvent) {
                    const n = await page.evaluate(() => {
                        const probe = (window as unknown as { __pdxKeyProbe: { n: number; off: () => void } }).__pdxKeyProbe;
                        probe.off();
                        return probe.n;
                    });
                    expect(n, `${at}: ${step.expectEvent.name} on ${step.expectEvent.selector}`).toBe(step.expectEvent.count ?? 1);
                }

                // Waited for, as toBeFocused() waits: a key can open what takes the focus from a module that
                // is still arriving (the image lightbox's viewer, #1612). A focus that never gets there
                // still fails, at the expect timeout.
                if (step.expectFocus) {
                    await expect.poll(() => focusMatches(page, step.expectFocus!), { message: `${at}: focus on ${step.expectFocus}` }).toBe(true);
                }
                if (step.expectFocusWithin) {
                    await expect.poll(() => focusWithin(page, step.expectFocusWithin!), { message: `${at}: focus within ${step.expectFocusWithin}` }).toBe(true);
                }
                if (step.expectAttr) {
                    const val = await page.locator(step.expectAttr.selector).first().getAttribute(step.expectAttr.name);
                    expect(val, `${at}: ${step.expectAttr.selector}[${step.expectAttr.name}]`).toBe(step.expectAttr.value);
                }
                if (step.expectActiveDescendant) {
                    await expectActiveDescendant(page, at, step.expectActiveDescendant);
                }
            }

            // The focus trap, after the last step: Tab and then Shift+Tab, TRAP_PRESSES times each, must
            // leave the focus inside the container. One Tab from a panel's first control reaches its second
            // with or without a trap, so a single expectFocusWithin step cannot tell the two apart.
            if (k.trapContainer) {
                const container = k.trapContainer;
                expect(await page.locator(container).count(), `trapContainer ${container} matches nothing after the last step`).toBeGreaterThan(0);
                for (const key of ['Tab', 'Shift+Tab']) {
                    for (let n = 1; n <= TRAP_PRESSES; n++) {
                        await page.keyboard.press(key);
                        await settle(page);
                        const probe = await focusProbe(page, container);
                        expect(probe.inside, `trap: ${key} ×${n} took the focus out of ${container}, to ${probe.focused}`).toBe(true);
                    }
                }
            }

            // Tab reach (#1683): from the top of the page, Tab must give the focus to every interactive
            // element the container holds.
            if (k.tabReachesAll) await expectTabReachesAll(page, k.tabReachesAll);
        });
    }
}

/**
 * Presses Tab from the top of the page, one press more than the page has interactive elements, and
 * fails naming each interactive element of `container` that never took the focus. An element counts
 * as interactive when the browser puts it in the tab order on its own (a link with an href, a button,
 * a field that is not disabled) or when it says so (`tabindex` ≥ 0), and when it is rendered.
 *
 * Except the rest of a roving tabindex (#1690): pdx-nav-menu's entries, a toolbar's buttons, give a
 * composite ONE Tab stop and the arrows for the rest, as the APG patterns say, and that component's
 * own keyboard certification holds it. An element out of the tab order is one of those when the
 * component it is nearest to has another element that IS the Tab stop. A link or a button with
 * `tabindex="-1"` and no such stop beside it still fails.
 */
async function expectTabReachesAll(page: any, container: string): Promise<void> {
    const marked = await page.evaluate((sel: string) => {
        const root = document.querySelector(sel);
        if (!root) throw new Error(`tabReachesAll: ${sel} matches nothing`);
        // Match: what the tab order takes without a tabindex, or with a tabindex that is not negative.
        const interactive = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex^="-"])';
        // The content of a closed <details> keeps its boxes and is skipped by the browser
        // (`content-visibility: hidden`): Tab does not go there, and `checkVisibility` says so.
        const rendered = (el: Element) => (el as HTMLElement).getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && el.checkVisibility();
        /** The custom element nearest above `el` inside the container: a custom element's tag has a dash. */
        const owner = (el: Element) => {
            for (let p = el.parentElement; p && p !== root; p = p.parentElement) if (p.localName.includes('-')) return p;
            return null;
        };
        const all = [...root.querySelectorAll(interactive)].filter(rendered);
        const stops = new Set(all.filter((el) => (el as HTMLElement).tabIndex >= 0).map(owner).filter(Boolean));
        const roving = (el: Element) => (el as HTMLElement).tabIndex < 0 && stops.has(owner(el));
        const inPage = [...document.querySelectorAll(interactive)].filter(rendered);
        const targets = all.filter((el) => !roving(el));
        targets.forEach((el, i) => el.setAttribute('data-pdx-tab-target', String(i)));
        (document.activeElement as HTMLElement | null)?.blur();
        return { targets: targets.map((el) => el.outerHTML.slice(0, 100)), presses: inPage.length + 1 };
    }, container);
    expect(marked.targets.length, `tabReachesAll: ${container} has no interactive element to reach`).toBeGreaterThan(0);
    const reached = new Set<string>();
    for (let n = 0; n < marked.presses; n++) {
        await page.keyboard.press('Tab');
        const at = await page.evaluate(() => document.activeElement?.closest('[data-pdx-tab-target]')?.getAttribute('data-pdx-tab-target') ?? null);
        if (at !== null) reached.add(at);
    }
    const missed = marked.targets.filter((_: string, i: number) => !reached.has(String(i)));
    expect(missed, `tabReachesAll: Tab never reached these in ${container}`).toEqual([]);
}
