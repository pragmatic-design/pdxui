/**
 * MANIFEST — pdx-tabs  (Web Component, light DOM)
 *
 * ⚠ DISTINCT from tab.manifest.ts: that one (`name: 'tab'`, tier 2B) certifies the
 * CSS-ONLY VARIANT (static `.pdx-tabs` + `.pdx-tab[aria-selected="true"]`, no JS). THIS one certifies the CUSTOM ELEMENT `<pdx-tabs>` with
 * its runtime logic (ARIA setup, indicator, focusGroup roving). Selectors and
 * scenarios differ because the real DOM differs.
 *
 * ── Verified DOM structure (packages/ui/src/tabs/pdx-tabs.pdx) ──
 *   render() = `<slot></slot>` → the children the dev writes are projected as
 *   DIRECT children of the <pdx-tabs> host (light DOM, no shadow). Canonical markup
 *   (verified in demo/showcase-new/pages/comp-tabs.pdx):
 *
 *     <pdx-tabs value="overview">
 *       <div class="pdx-tabs" role="tablist">
 *         <button class="pdx-tab" data-tab="overview">Overview</button>
 *         <button class="pdx-tab" data-tab="features">Features</button>
 *         ...
 *       </div>
 *       <div data-tab-panel="overview">...</div>
 *       <div data-tab-panel="features">...</div>
 *     </pdx-tabs>
 *
 *   The dev provides: the tablist container (class `.pdx-tabs` + `role="tablist"`),
 *   the tabs as <button class="pdx-tab" data-tab="X">, the panels as <div data-tab-panel="X">.
 *   getTabList() = querySelector('[role="tablist"]') with a fallback to '.pdx-tabs'.
 *
 *   In a rAF after mount, the setup (pdx-tabs.ts:151-217) adds, on the real children:
 *     · on every [data-tab]:    id (the author's, or "pdx-tabs-{n}-tab-{v}"), role="tab",
 *                              aria-controls = the id of its panel
 *     · on every [data-tab-panel]: id (the author's, or "pdx-tabs-{n}-panel-{v}"), role="tabpanel",
 *                              aria-labelledby = the id of its tab. {n} is per instance.
 *     · on the tablist:         aria-orientation="{orientation}"
 *     · creates <span class="pdx-tab-indicator"> appended to the tablist (NOT for variant=pills)
 *     · focusGroup(el, { selector:'[data-tab]:not([disabled])', orientation, wrap:true })
 *     · activate(initial): initial = the `value` prop || the first data-tab
 *
 *   activate(value) (pdx-tabs.ts:42-79) sets, on EVERY tab:
 *     · aria-selected = String(v===value)   → "true" on the active one, "false" on the others
 *     · tabindex      = active ? "0" : "-1" (roving: a single tabbable tab)
 *   and on EVERY panel: display = active ? '' : 'none' (mount=eager, the default).
 *   Then it writes its `value` model, which dispatches 'value-change' { value } (#289; it was
 *   'pdx-change'). The strip, a tab, a panel and the indicator carry `data-part` (list, tab, panel,
 *   indicator); `loading`, `bordered` and a strip that does not fit one row are the host's custom
 *   states `loading`, `bordered`, `overflow`.
 *
 *   Keyboard = focusGroup (core). orientation horizontal → ArrowLeft/Right (+ wrap),
 *   Home/End to the ends; onFocus with activation=automatic (the default) → activate(tab)
 *   on focus. NB: focusGroup needs an ALREADY FOCUSED MEMBER to navigate → the keyboard
 *   initialFocus points at the ACTIVE tab (the only one with tabindex=0). Do NOT use Tab as the
 *   first step: it would move the focus OUT of the group.
 *
 * ── Contracts kept conservative across all 13 themes (NO theme-specific px) ──
 *   The themes change the tab's radius/colour/padding/min-height (cupertino/playful/pragmatic
 *   override it in the pill variant; metro/cyberpunk zero the radii). So we assert only
 *   structural invariants: tablist display flex, tab cursor pointer + height>0, the active tab
 *   aria-selected="true", row alignment (the same top), tabs contained in the tablist,
 *   the active panel below the tablist (horizontal).
 *
 * ── Export/registration: VERIFIED ──
 *   · packages/ui/package.json:143 → "./tabs": { "import": "./src/tabs/pdx-tabs.pdx" } ✓
 *   · packages/ui/src/index.ts:98  → import './tabs/pdx-tabs.pdx'; ✓
 *   No registration blocker.
 *
 * ── No blocking BUG. Minor notes ──
 *   · Before the rAF the tabs have no `tabindex` until activate() runs: the scenario starts
 *     with value="overview" so the setup sets the roving state within the first rAF.
 *   · The axe scan runs after the runner's waitFor, when the ARIA is already applied.
 */
import type { ComponentManifest } from './_types';

export const tabs: ComponentManifest = {
    name: 'tabs',
    tag: 'pdx-tabs',
    tier: '3',
    status: 'wip',
    imports: ['@pdxui/ui/tabs'],

    // ── Scenarios ──
    // >=3 tabs, one of them active through the `value` prop. Markup = the canonical one from the showcase.
    // The panels have real content (the height is content-driven → isolation skipHeight).
    scenarios: [
        {
            // Each variant with a tab selected (#1522): a theme's selected-tab rule meets every variant
            // since the variant chooses the shape (#632, #1090). Neumorphic's pressed look gave a pill
            // its inset background and left the pill's white label: 1.22:1. tabs-selected-contrast.spec.ts
            // measures the three labels in the 13 themes and both schemes.
            id: 'tabs-variants-selected',
            title: 'Tabs — line, card, pills and segmented, one tab selected in each',
            html: `
                <div style="display: grid; gap: 16px; width: 640px; max-width: 100%;">
                    <pdx-tabs value="b" data-test="tabs-line">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                    <pdx-tabs value="b" variant="card" data-test="tabs-card">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                    <pdx-tabs value="b" variant="pills" data-test="tabs-pills">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                    <pdx-tabs value="b" variant="segmented" data-test="tabs-segmented">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // Pills, horizontal and vertical, and card: the variants #1779 must leave as they were. Its
            // baselines were taken with the stylesheets before #1779 and pass with those after.
            id: 'tabs-pills',
            title: 'Tabs — pills horizontal and vertical, and card',
            html: `
                <div style="display: grid; gap: 16px; width: 480px;">
                    <pdx-tabs value="b" variant="pills" label="Status">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button><button class="pdx-tab" data-tab="c">Closed</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div><div data-tab-panel="c">Closed.</div>
                    </pdx-tabs>
                    <pdx-tabs value="a" variant="pills" orientation="vertical" label="Status, vertical">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                    <pdx-tabs value="a" variant="card" label="Status, card">
                        <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a">All</button><button class="pdx-tab" data-tab="b">Open</button></div>
                        <div data-tab-panel="a">All.</div><div data-tab-panel="b">Open.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // #1779: the tabs joined in one frame, the radius on the group's outer corners only;
            // horizontal, and vertical where the outer corners are the first tab's top and the last's bottom.
            id: 'tabs-segmented',
            title: 'Tabs — segmented, horizontal and vertical',
            html: `
                <div style="display: grid; gap: 24px; width: 640px; max-width: 100%; justify-items: start;">
                    <pdx-tabs value="two" variant="segmented" label="Range" data-test="seg">
                        <div class="pdx-tabs" role="tablist" data-test="seg-list">
                            <button class="pdx-tab" data-tab="one" data-test="seg-one">Day</button>
                            <button class="pdx-tab" data-tab="two" data-test="seg-two">Week</button>
                            <button class="pdx-tab" data-tab="three" data-test="seg-three">Month</button>
                        </div>
                        <div data-tab-panel="one" data-test="seg-panel-one">The day.</div>
                        <div data-tab-panel="two" data-test="seg-panel-two">The week.</div>
                        <div data-tab-panel="three" data-test="seg-panel-three">The month.</div>
                    </pdx-tabs>
                    <pdx-tabs value="b" variant="segmented" orientation="vertical" label="Section" data-test="segv">
                        <div class="pdx-tabs" role="tablist" data-test="segv-list">
                            <button class="pdx-tab" data-tab="a" data-test="segv-a">Profile</button>
                            <button class="pdx-tab" data-tab="b" data-test="segv-b">Security</button>
                            <button class="pdx-tab" data-tab="c" data-test="segv-c">Billing</button>
                        </div>
                        <div data-tab-panel="a">Profile.</div>
                        <div data-tab-panel="b">Security.</div>
                        <div data-tab-panel="c">Billing.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // #1779: --pdx-tab-radius set by a container, 0 and 12px, read by segmented and by pills, in
            // every theme: the four themes that draw their own pills read it too.
            id: 'tabs-tab-radius',
            title: 'Tabs — --pdx-tab-radius at 0 and 12px, segmented and pills',
            html: `
                <div style="display: grid; gap: 24px; width: 640px; max-width: 100%; justify-items: start;">
                    <div style="--pdx-tab-radius: 0px;">
                        <pdx-tabs value="b" variant="segmented" label="Square" data-test="seg0">
                            <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a" data-test="seg0-a">One</button><button class="pdx-tab" data-tab="b">Two</button><button class="pdx-tab" data-tab="c" data-test="seg0-c">Three</button></div>
                            <div data-tab-panel="a">One.</div><div data-tab-panel="b">Two.</div><div data-tab-panel="c">Three.</div>
                        </pdx-tabs>
                    </div>
                    <div style="--pdx-tab-radius: 12px;">
                        <pdx-tabs value="b" variant="segmented" label="Rounded" data-test="seg12">
                            <div class="pdx-tabs" role="tablist"><button class="pdx-tab" data-tab="a" data-test="seg12-a">One</button><button class="pdx-tab" data-tab="b">Two</button><button class="pdx-tab" data-tab="c" data-test="seg12-c">Three</button></div>
                            <div data-tab-panel="a">One.</div><div data-tab-panel="b">Two.</div><div data-tab-panel="c">Three.</div>
                        </pdx-tabs>
                    </div>
                    <div style="--pdx-tab-radius: 0px;">
                        <pdx-tabs value="b" variant="pills" label="Square pills" data-test="pills0">
                            <div class="pdx-tabs" role="tablist" data-test="pills0-list"><button class="pdx-tab" data-tab="a">One</button><button class="pdx-tab" data-tab="b" data-test="pills0-b">Two</button></div>
                            <div data-tab-panel="a">One.</div><div data-tab-panel="b">Two.</div>
                        </pdx-tabs>
                    </div>
                    <div style="--pdx-tab-radius: 12px;">
                        <pdx-tabs value="b" variant="pills" label="Rounded pills" data-test="pills12">
                            <div class="pdx-tabs" role="tablist" data-test="pills12-list"><button class="pdx-tab" data-tab="a">One</button><button class="pdx-tab" data-tab="b" data-test="pills12-b">Two</button></div>
                            <div data-tab-panel="a">One.</div><div data-tab-panel="b">Two.</div>
                        </pdx-tabs>
                    </div>
                </div>`,
        },
        {
            // #1779: `full` — the list takes the box's width and the tabs share it, segmented and line.
            id: 'tabs-full',
            title: 'Tabs — full, segmented and line',
            html: `
                <div data-test="full-box" style="display: grid; gap: 24px; width: 480px; max-width: 100%;">
                    <pdx-tabs value="b" variant="segmented" full label="Plan" data-test="segf">
                        <div class="pdx-tabs" role="tablist" data-test="segf-list">
                            <button class="pdx-tab" data-tab="a" data-test="segf-a">Free</button>
                            <button class="pdx-tab" data-tab="b" data-test="segf-b">Team</button>
                            <button class="pdx-tab" data-tab="c" data-test="segf-c">Enterprise</button>
                        </div>
                        <div data-tab-panel="a">Free.</div><div data-tab-panel="b">Team.</div><div data-tab-panel="c">Enterprise.</div>
                    </pdx-tabs>
                    <pdx-tabs value="a" full label="Details" data-test="linef">
                        <div class="pdx-tabs" role="tablist" data-test="linef-list">
                            <button class="pdx-tab" data-tab="a" data-test="linef-a">Summary</button>
                            <button class="pdx-tab" data-tab="b" data-test="linef-b">History</button>
                            <button class="pdx-tab" data-tab="c" data-test="linef-c">Files</button>
                        </div>
                        <div data-tab-panel="a">Summary.</div><div data-tab-panel="b">History.</div><div data-tab-panel="c">Files.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            id: 'tabs-basic',
            title: 'Tabs — Basic (3 tabs, "two" active)',
            html: `
                <div style="width: 640px; max-width: 100%;">
                    <pdx-tabs value="two" data-test="tabs">
                        <div class="pdx-tabs" role="tablist" data-test="tablist">
                            <button class="pdx-tab" data-tab="one" data-test="tab-one">One</button>
                            <button class="pdx-tab" data-tab="two" data-test="tab-two">Two</button>
                            <button class="pdx-tab" data-tab="three" data-test="tab-three">Three</button>
                        </div>
                        <div data-tab-panel="one" data-test="panel-one">First panel content goes here.</div>
                        <div data-tab-panel="two" data-test="panel-two">Second panel content goes here.</div>
                        <div data-tab-panel="three" data-test="panel-three">Third panel content goes here.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            id: 'tabs-bordered',
            title: 'Tabs — Bordered container',
            html: `
                <div style="width: 640px; max-width: 100%;">
                    <pdx-tabs value="a" bordered data-test="tabs-bordered">
                        <div class="pdx-tabs" role="tablist" data-test="tablist-bordered">
                            <button class="pdx-tab" data-tab="a" data-test="tabb-a">Alpha</button>
                            <button class="pdx-tab" data-tab="b" data-test="tabb-b">Beta</button>
                            <button class="pdx-tab" data-tab="c" data-test="tabb-c">Gamma</button>
                        </div>
                        <div data-tab-panel="a" data-test="panelb-a">Alpha content.</div>
                        <div data-tab-panel="b" data-test="panelb-b">Beta content.</div>
                        <div data-tab-panel="c" data-test="panelb-c">Gamma content.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // Two tabs with the same values. Ids derived from the value alone
            // (`pdx-tab-general`) would repeat across the two instances: axe `duplicate-id-aria`.
            id: 'tabs-two-instances',
            title: 'Tabs — two instances with the same values',
            html: `
                <div style="width: 640px; max-width: 100%; display: grid; gap: 16px;">
                    <pdx-tabs value="general" label="Account" data-test="tabs-a">
                        <div class="pdx-tabs" role="tablist">
                            <button class="pdx-tab" data-tab="general">General</button>
                            <button class="pdx-tab" data-tab="billing">Billing</button>
                        </div>
                        <div data-tab-panel="general">Account, general.</div>
                        <div data-tab-panel="billing">Account, billing.</div>
                    </pdx-tabs>
                    <pdx-tabs value="general" label="Workspace" data-test="tabs-b">
                        <div class="pdx-tabs" role="tablist">
                            <button class="pdx-tab" data-tab="general">General</button>
                            <button class="pdx-tab" data-tab="billing">Billing</button>
                        </div>
                        <div data-tab-panel="general">Workspace, general.</div>
                        <div data-tab-panel="billing">Workspace, billing.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // Tabs in a tabs panel, the inner sharing a value ("general") with the outer.
            // An outer that finds the inner tabs and panels too would, switched away and back (the
            // setup), hide the inner active panel and show the inner "general" one in its place.
            id: 'tabs-nested',
            title: 'Tabs — tabs inside a tabs panel',
            html: `
                <div style="width: 640px; max-width: 100%;">
                    <pdx-tabs value="general" label="Settings" data-test="tabs-outer">
                        <div class="pdx-tabs" role="tablist">
                            <button class="pdx-tab" data-tab="general">General</button>
                            <button class="pdx-tab" data-tab="advanced">Advanced</button>
                        </div>
                        <div data-tab-panel="general">
                            <pdx-tabs value="profile" label="Account" data-test="tabs-inner">
                                <div class="pdx-tabs" role="tablist">
                                    <button class="pdx-tab" data-tab="profile">Profile</button>
                                    <button class="pdx-tab" data-tab="general">Security</button>
                                </div>
                                <div data-tab-panel="profile" data-test="inner-profile">Profile form.</div>
                                <div data-tab-panel="general" data-test="inner-security">Security form.</div>
                            </pdx-tabs>
                        </div>
                        <div data-tab-panel="advanced">Advanced settings.</div>
                    </pdx-tabs>
                </div>`,
            setup: `
                const outer = document.querySelector('section:not([hidden]) [data-test="tabs-outer"]');
                for (let i = 0; i < 30 && outer.querySelectorAll('[role="tab"]').length < 4; i++) await new Promise(r => requestAnimationFrame(r));
                await new Promise(r => requestAnimationFrame(r));
                outer.select('advanced');
                outer.select('general');`,
        },
        {
            // Five tabs in 240px, the last one active. A strip that neither scrolls nor wraps
            // leaves the tabs past the edge cut off, on a phone, by the page's overflow-x: clip.
            id: 'tabs-narrow',
            title: 'Tabs — five tabs in a box narrower than them, the last one active',
            html: `
                <div data-test="tabs-box" style="width: 240px;">
                    <pdx-tabs value="support" label="Product" data-test="tabs-narrow">
                        <div class="pdx-tabs" role="tablist" data-test="tablist-narrow">
                            <button class="pdx-tab" data-tab="overview">Overview</button>
                            <button class="pdx-tab" data-tab="features">Features</button>
                            <button class="pdx-tab" data-tab="pricing">Pricing</button>
                            <button class="pdx-tab" data-tab="reviews">Reviews</button>
                            <button class="pdx-tab" data-tab="support" data-test="tabn-last">Support</button>
                        </div>
                        <div data-tab-panel="overview">Overview.</div>
                        <div data-tab-panel="features">Features.</div>
                        <div data-tab-panel="pricing">Pricing.</div>
                        <div data-tab-panel="reviews">Reviews.</div>
                        <div data-tab-panel="support">Support.</div>
                    </pdx-tabs>
                </div>`,
        },
        {
            // #1702: the bar after the strip. Six tabs in 320px with overflow="menu" and the last one
            // active, so some go to the "More tabs" menu and the active one stays; and a card strip
            // with room to spare and only the "+".
            id: 'tabs-edit',
            title: 'Tabs — addable, reorderable, overflow="menu" in a narrow box; a card strip with "+"',
            html: `
                <div data-test="edit-box" style="width: 320px;">
                    <pdx-tabs value="six" label="Open invoices" addable reorderable overflow="menu" data-test="tabs-edit">
                        <div class="pdx-tabs" role="tablist" data-test="tablist-edit">
                            <button class="pdx-tab" data-tab="one">INV-1001</button>
                            <button class="pdx-tab" data-tab="two">INV-1002</button>
                            <button class="pdx-tab" data-tab="three">INV-1003</button>
                            <button class="pdx-tab" data-tab="four">INV-1004</button>
                            <button class="pdx-tab" data-tab="five">INV-1005</button>
                            <button class="pdx-tab" data-tab="six" data-test="tabe-active">INV-1006</button>
                        </div>
                        <div data-tab-panel="one">One.</div>
                        <div data-tab-panel="two">Two.</div>
                        <div data-tab-panel="three">Three.</div>
                        <div data-tab-panel="four">Four.</div>
                        <div data-tab-panel="five">Five.</div>
                        <div data-tab-panel="six">Six.</div>
                    </pdx-tabs>
                </div>
                <div data-test="card-box" style="width: 480px; margin-top: 24px;">
                    <pdx-tabs value="a" variant="card" label="Drafts" addable data-test="tabs-card-add">
                        <div class="pdx-tabs" role="tablist" data-test="tablist-card-add">
                            <button class="pdx-tab" data-tab="a">Draft A</button>
                            <button class="pdx-tab" data-tab="b" data-test="tabc-last">Draft B</button>
                        </div>
                        <div data-tab-panel="a">Draft A.</div>
                        <div data-tab-panel="b">Draft B.</div>
                    </pdx-tabs>
                </div>`,
            // The bar's controller is a chunk the tabs import once one of the props is set, so the bar
            // comes a little after the mount: wait for both bars, and for the narrow strip's split.
            setup: `
                const narrow = document.querySelector('section:not([hidden]) [data-test="tabs-edit"]');
                const card = document.querySelector('section:not([hidden]) [data-test="tabs-card-add"]');
                const done = () => narrow && card && narrow.querySelector('[data-part="add"]') && card.querySelector('[data-part="add"]')
                    && narrow.matches(':state(collapsed)');
                for (let i = 0; i < 60 && !done(); i++) await new Promise(r => requestAnimationFrame(r));`,
        },
        {
            // #1931: closable tabs, written as the docs' demo wrote them — the close mark a span with
            // role="button", tabindex="-1" and a name, inside the tab. axe reported it as
            // nested-interactive. The component makes the mark a hidden pointer target: no role, no
            // tabindex, aria-hidden. Delete and the tab's context menu close a tab from the keyboard.
            id: 'tabs-closable',
            title: 'Tabs — closable, the close mark inside each tab',
            html: `
                <pdx-tabs value="b" label="Open files" data-test="tabs-closable">
                    <div class="pdx-tabs" role="tablist" data-test="tablist-closable">
                        <button class="pdx-tab" data-tab="a">index.ts <span data-tab-close role="button" tabindex="-1" aria-label="Close">&times;</span></button>
                        <button class="pdx-tab" data-tab="b" data-test="tabx-active">app.pdx <span data-tab-close role="button" tabindex="-1" aria-label="Close" data-test="tabx-close">&times;</span></button>
                        <button class="pdx-tab" data-tab="c">styles.css</button>
                    </div>
                    <div data-tab-panel="a">index.ts</div>
                    <div data-tab-panel="b">app.pdx</div>
                    <div data-tab-panel="c">styles.css</div>
                </pdx-tabs>`,
        },
    ],

    // ── Dim. 1: the mathematical contract (universal across all 13 themes) ──
    contracts: {
        scenarios: {
            'tabs-closable': {
                composition: [
                    {
                        // #1931: the close mark is drawn inside its tab's box, in every theme.
                        description: 'the close mark sits inside its tab',
                        parent: 'section:not([hidden]) [data-test="tablist-closable"]',
                        children: {
                            tab: 'section:not([hidden]) [data-test="tabx-active"]',
                            close: 'section:not([hidden]) [data-test="tabx-close"]',
                        },
                        relations: [
                            { description: 'close mark within its tab', left: 'close', op: 'contained-in', right: 'tab' },
                        ],
                    },
                ],
            },
            'tabs-basic': {
                standalone: [
                    {
                        // Tablist: display flex (a row of tabs). An invariant of the .pdx-tabs container.
                        selector: 'section:not([hidden]) [data-test="tablist"]',
                        description: 'tablist renders as a flex row',
                        display: { op: 'oneOf', value: ['flex', 'inline-flex'] },
                    },
                    {
                        // Tab: cursor pointer (it is a clickable <button>).
                        selector: 'section:not([hidden]) [data-test="tab-one"]',
                        description: 'tab has cursor pointer',
                        cursor: { op: 'is', value: 'pointer' },
                    },
                    {
                        // Tab: appreciable height (the .pdx-tab min-height is ~2.75rem, theme-dependent → only >0).
                        selector: 'section:not([hidden]) [data-test="tab-one"]',
                        description: 'tab has a measurable height',
                        height: { op: '>', value: 0 },
                    },
                ],
                composition: [
                    {
                        // The three tabs share the same top (a single row, align-items:center) and
                        // have the same height (a uniform style hierarchy between the active one and the others).
                        description: 'all tabs sit on the same row with equal height',
                        parent: 'section:not([hidden]) [data-test="tablist"]',
                        children: {
                            one: 'section:not([hidden]) [data-test="tab-one"]',
                            two: 'section:not([hidden]) [data-test="tab-two"]',
                            three: 'section:not([hidden]) [data-test="tab-three"]',
                        },
                        relations: [
                            { description: 'tab one/two same top', left: 'one.top', op: '==', right: 'two.top', tolerance: 3 },
                            { description: 'tab two/three same top', left: 'two.top', op: '==', right: 'three.top', tolerance: 3 },
                            { description: 'tab one/two same height', left: 'one.height', op: '==', right: 'two.height', tolerance: 4 },
                            { description: 'tab two/three same height', left: 'two.height', op: '==', right: 'three.height', tolerance: 4 },
                            // Order in the row: two is to the right of one, three to the right of two.
                            { description: 'two.left > one.left', left: 'two.left', op: '>', right: 'one.left' },
                            { description: 'three.left > two.left', left: 'three.left', op: '>', right: 'two.left' },
                        ],
                    },
                    {
                        // Containment: every tab sits INSIDE the tablist (no overflow of the box).
                        description: 'tabs are contained within the tablist box',
                        parent: 'section:not([hidden]) [data-test="tablist"]',
                        children: {
                            tablist: 'section:not([hidden]) [data-test="tablist"]',
                            one: 'section:not([hidden]) [data-test="tab-one"]',
                            three: 'section:not([hidden]) [data-test="tab-three"]',
                        },
                        relations: [
                            { description: 'first tab within tablist', left: 'one', op: 'contained-in', right: 'tablist' },
                            { description: 'last tab within tablist', left: 'three', op: 'contained-in', right: 'tablist' },
                        ],
                    },
                    {
                        // The active panel (data-test="panel-two", value="two") BELOW the tablist (horizontal):
                        // its top is >= the bottom of the tablist. An invariant of the tablist→panel column layout.
                        description: 'active panel sits below the tablist (horizontal layout)',
                        parent: 'section:not([hidden]) [data-test="tabs"]',
                        children: {
                            tablist: 'section:not([hidden]) [data-test="tablist"]',
                            panel: 'section:not([hidden]) [data-test="panel-two"]',
                        },
                        relations: [
                            { description: 'panel.top >= tablist.bottom', left: 'panel.top', op: '>=', right: 'tablist.bottom', tolerance: 2 },
                        ],
                    },
                    {
                        // The variant chooses the shape in every theme (#1090): line is not a pill, also in
                        // the themes whose tab indicator is `pill`, which turned every variant into pills.
                        // A pill's corners meet: their diameter is its height. Neumorphic's soft 16px corners
                        // on a 40px tab are its line, not a pill.
                        description: 'line: the active tab is not a pill',
                        parent: 'section:not([hidden]) [data-test="tablist"]',
                        children: { tab: 'section:not([hidden]) [data-test="tab-two"]' },
                        relations: [
                            { description: 'corner diameter < height', left: 'tab.borderBottomRightRadius + tab.borderBottomRightRadius', op: '<', right: 'tab.height' },
                        ],
                    },
                ],
            },
            'tabs-bordered': {
                standalone: [
                    {
                        // Bordered: the host box has a non-negative border width (metro/cyberpunk may zero it).
                        selector: 'section:not([hidden]) [data-test="tabs-bordered"]',
                        description: 'bordered tabs host has non-negative border width',
                        border: { all: { width: { op: '>=', value: 0 } } },
                    },
                    {
                        // Bordered: non-negative radius (across themes).
                        selector: 'section:not([hidden]) [data-test="tabs-bordered"]',
                        description: 'bordered tabs host has non-negative border radius',
                        radius: { all: { op: '>=', value: 0 } },
                    },
                ],
                composition: [
                    {
                        // Bordered line keeps its shape in a pill theme too (#1090).
                        description: 'bordered line: the active tab is not a pill',
                        parent: 'section:not([hidden]) [data-test="tablist-bordered"]',
                        children: { tab: 'section:not([hidden]) [data-test="tabb-a"]' },
                        relations: [
                            { description: 'corner diameter < height', left: 'tab.borderBottomRightRadius + tab.borderBottomRightRadius', op: '<', right: 'tab.height' },
                        ],
                    },
                ],
                // Bordered is a custom state of the host (#289), what tabs.css selects; no class.
                states: [
                    {
                        description: 'bordered is the custom state :state(bordered)',
                        selector: 'section:not([hidden]) [data-test="tablist-bordered"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="tabs-bordered"]', name: 'bordered' },
                        changes: {},
                    },
                ],
            },
            // After the outer tabs switch away and back, the inner tabs still show their own
            // active panel, not the one that shares the outer value.
            'tabs-nested': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="inner-profile"]', description: 'the inner active panel is shown',
                      height: { op: '>', value: 0 } },
                    { selector: 'section:not([hidden]) [data-test="inner-security"]', description: 'the inner panel sharing the outer value stays hidden',
                      display: { op: 'is', value: 'none' } },
                ],
            },
            // A strip narrower than its tabs keeps one row and scrolls it, with the active
            // tab brought into view; otherwise the tabs run past the box and the page's clip cuts them off.
            'tabs-narrow': {
                composition: [
                    {
                        // Numeric edges, not `contained-in`: see pagination-narrow.
                        description: 'narrow box: the strip and its active tab stay inside the box',
                        parent: 'section:not([hidden]) [data-test="tabs-box"]',
                        children: {
                            box: 'section:not([hidden]) [data-test="tabs-box"]',
                            strip: 'section:not([hidden]) [data-test="tablist-narrow"]',
                            active: 'section:not([hidden]) [data-test="tabn-last"]',
                            first: 'section:not([hidden]) [data-test="tablist-narrow"] .pdx-tab:first-child',
                        },
                        relations: [
                            { description: 'strip right edge within the box', left: 'strip.right', op: '<=', right: 'box.right', tolerance: 1 },
                            { description: 'active tab right edge within the box', left: 'active.right', op: '<=', right: 'box.right', tolerance: 1 },
                            { description: 'active tab left edge within the box', left: 'active.left', op: '>=', right: 'box.left', tolerance: 1 },
                            // Scrolled, not wrapped: the tabs keep one row.
                            { description: 'the tabs keep one row', left: 'active.top', op: '==', right: 'first.top', tolerance: 3 },
                        ],
                    },
                ],
                // The scrolled strip is the host's custom state `overflow` (#289), what tabs.css selects.
                states: [
                    {
                        description: 'a strip that does not fit is the custom state :state(overflow)',
                        selector: 'section:not([hidden]) [data-test="tablist-narrow"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="tabs-narrow"]', name: 'overflow' },
                        changes: {},
                    },
                ],
            },
            // #1702: the "+" and the "More tabs" button are laid over the end of the strip, which runs
            // on under them, so the theme's line, card band or pill track is unbroken; no tab on the
            // strip goes under the bar. The tabs that do not fit leave the strip, and the active one is
            // never among them.
            'tabs-edit': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="tabs-edit"] [data-part="add"]', description: 'the "+" is a target at least 24px tall',
                      height: { op: '>=', value: 24 } },
                    { selector: 'section:not([hidden]) [data-test="tabs-edit"] [data-part="add"]', description: 'the "+" is at least 24px wide',
                      width: { op: '>=', value: 24 } },
                    { selector: 'section:not([hidden]) [data-test="tabs-edit"] .pdx-tabs-more', description: 'the "More tabs" button is at least 24px wide',
                      width: { op: '>=', value: 24 } },
                    { selector: 'section:not([hidden]) [data-test="tabe-active"]', description: 'the active tab stays on the strip',
                      display: { op: 'isNot', value: 'none' } },
                ],
                composition: [
                    {
                        description: 'narrow box, menu: the bar over the end of the strip, after the active tab, inside the box',
                        parent: 'section:not([hidden]) [data-test="edit-box"]',
                        children: {
                            box: 'section:not([hidden]) [data-test="edit-box"]',
                            strip: 'section:not([hidden]) [data-test="tablist-edit"]',
                            bar: 'section:not([hidden]) [data-test="tabs-edit"] [data-part="actions"]',
                            active: 'section:not([hidden]) [data-test="tabe-active"]',
                        },
                        relations: [
                            { description: 'the strip runs on under the bar', left: 'bar.right', op: '<=', right: 'strip.right', tolerance: 1 },
                            { description: 'the bar ends inside the box', left: 'bar.right', op: '<=', right: 'box.right', tolerance: 1 },
                            { description: 'the bar is inside the strip\'s row', left: 'bar.top', op: '>=', right: 'strip.top', tolerance: 1 },
                            { description: 'the bar ends above the strip\'s bottom', left: 'bar.bottom', op: '<=', right: 'strip.bottom', tolerance: 1 },
                            { description: 'the active tab ends before the bar', left: 'active.right', op: '<=', right: 'bar.left', tolerance: 1 },
                            { description: 'the active tab starts inside the strip', left: 'active.left', op: '>=', right: 'strip.left', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'card strip with "+": the bar over the end of the band, after the last tab, inside the box',
                        parent: 'section:not([hidden]) [data-test="card-box"]',
                        children: {
                            box: 'section:not([hidden]) [data-test="card-box"]',
                            strip: 'section:not([hidden]) [data-test="tablist-card-add"]',
                            bar: 'section:not([hidden]) [data-test="tabs-card-add"] [data-part="actions"]',
                            last: 'section:not([hidden]) [data-test="tabc-last"]',
                        },
                        relations: [
                            { description: 'the last tab ends before the bar', left: 'last.right', op: '<=', right: 'bar.left', tolerance: 1 },
                            { description: 'the strip runs on under the bar', left: 'bar.right', op: '<=', right: 'strip.right', tolerance: 1 },
                            { description: 'the bar ends inside the box', left: 'bar.right', op: '<=', right: 'box.right', tolerance: 1 },
                            { description: 'the bar is inside the strip\'s row', left: 'bar.top', op: '>=', right: 'strip.top', tolerance: 1 },
                            { description: 'the bar ends above the strip\'s bottom', left: 'bar.bottom', op: '<=', right: 'strip.bottom', tolerance: 1 },
                        ],
                    },
                ],
                states: [
                    {
                        description: 'the bar is there: the custom state :state(actions)',
                        selector: 'section:not([hidden]) [data-test="tablist-edit"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="tabs-edit"]', name: 'actions' },
                        changes: {},
                    },
                    {
                        description: 'tabs are in the menu: the custom state :state(collapsed)',
                        selector: 'section:not([hidden]) [data-test="tablist-edit"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="tabs-edit"]', name: 'collapsed' },
                        changes: {},
                    },
                ],
            },
            // #1779: segmented. One frame, no gaps, the radius only on the group's outer corners, the
            // selected tab filled: measured in every theme, since the variant chooses the shape (#1090).
            'tabs-segmented': {
                standalone: [
                    { selector: 'section:not([hidden]) [data-test="seg-two"]', description: 'segmented: the selected tab is filled',
                      backgroundColor: { op: 'isNot', value: 'rgba(0, 0, 0, 0)' } },
                    { selector: 'section:not([hidden]) [data-test="seg-one"]', description: 'segmented: a tab not selected is not filled',
                      backgroundColor: { op: 'is', value: 'rgba(0, 0, 0, 0)' } },
                    { selector: 'section:not([hidden]) [data-test="segv-b"]', description: 'segmented vertical: the selected tab is filled',
                      backgroundColor: { op: 'isNot', value: 'rgba(0, 0, 0, 0)' } },
                    { selector: 'section:not([hidden]) [data-test="segv-a"]', description: 'segmented vertical: a tab not selected is not filled',
                      backgroundColor: { op: 'is', value: 'rgba(0, 0, 0, 0)' } },
                    { selector: 'section:not([hidden]) [data-test="seg-list"] .pdx-tab-indicator', description: 'segmented: no sliding indicator',
                      count: { op: '==', value: 0 } },
                ],
                composition: [
                    {
                        description: 'segmented: one row, one height, each tab starting where the previous ends',
                        parent: 'section:not([hidden]) [data-test="seg-list"]',
                        children: {
                            one: 'section:not([hidden]) [data-test="seg-one"]',
                            two: 'section:not([hidden]) [data-test="seg-two"]',
                            three: 'section:not([hidden]) [data-test="seg-three"]',
                        },
                        relations: [
                            { description: 'one/two same top', left: 'one.top', op: '==', right: 'two.top', tolerance: 0.5 },
                            { description: 'two/three same top', left: 'two.top', op: '==', right: 'three.top', tolerance: 0.5 },
                            { description: 'one/two same height', left: 'one.height', op: '==', right: 'two.height', tolerance: 0.5 },
                            { description: 'two/three same height', left: 'two.height', op: '==', right: 'three.height', tolerance: 0.5 },
                            { description: 'no gap: two\'s leading border lies on one\'s trailing border', left: 'two.left + two.borderLeftWidth', op: '==', right: 'one.right', tolerance: 0.5 },
                            { description: 'no gap: three\'s leading border lies on two\'s trailing border', left: 'three.left + three.borderLeftWidth', op: '==', right: 'two.right', tolerance: 0.5 },
                        ],
                    },
                    {
                        description: 'segmented: the inner corners are square, the outer ones share one radius',
                        parent: 'section:not([hidden]) [data-test="seg-list"]',
                        children: {
                            one: 'section:not([hidden]) [data-test="seg-one"]',
                            two: 'section:not([hidden]) [data-test="seg-two"]',
                            three: 'section:not([hidden]) [data-test="seg-three"]',
                        },
                        relations: [
                            { description: 'first tab, top-right square', left: 'one.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'first tab, bottom-right square', left: 'one.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, top-left square', left: 'two.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, top-right square', left: 'two.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, bottom-right square', left: 'two.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, bottom-left square', left: 'two.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, top-left square', left: 'three.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, bottom-left square', left: 'three.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'first tab, the two outer corners equal', left: 'one.borderTopLeftRadius', op: '==', right: 'one.borderBottomLeftRadius', tolerance: 0 },
                            { description: 'last tab, the two outer corners equal', left: 'three.borderTopRightRadius', op: '==', right: 'three.borderBottomRightRadius', tolerance: 0 },
                            { description: 'first and last tabs, the same outer radius', left: 'one.borderTopLeftRadius', op: '==', right: 'three.borderTopRightRadius', tolerance: 0 },
                        ],
                    },
                    {
                        description: 'segmented vertical: one column, one width, each tab starting where the previous ends',
                        parent: 'section:not([hidden]) [data-test="segv-list"]',
                        children: {
                            a: 'section:not([hidden]) [data-test="segv-a"]',
                            b: 'section:not([hidden]) [data-test="segv-b"]',
                            c: 'section:not([hidden]) [data-test="segv-c"]',
                        },
                        relations: [
                            { description: 'a/b same left', left: 'a.left', op: '==', right: 'b.left', tolerance: 0.5 },
                            { description: 'b/c same left', left: 'b.left', op: '==', right: 'c.left', tolerance: 0.5 },
                            { description: 'a/b same width', left: 'a.width', op: '==', right: 'b.width', tolerance: 0.5 },
                            { description: 'b/c same width', left: 'b.width', op: '==', right: 'c.width', tolerance: 0.5 },
                            { description: 'no gap: b\'s top border lies on a\'s bottom border', left: 'b.top + b.borderTopWidth', op: '==', right: 'a.bottom', tolerance: 0.5 },
                            { description: 'no gap: c\'s top border lies on b\'s bottom border', left: 'c.top + c.borderTopWidth', op: '==', right: 'b.bottom', tolerance: 0.5 },
                        ],
                    },
                    {
                        description: 'segmented vertical: the outer corners are the first tab\'s top and the last tab\'s bottom',
                        parent: 'section:not([hidden]) [data-test="segv-list"]',
                        children: {
                            a: 'section:not([hidden]) [data-test="segv-a"]',
                            b: 'section:not([hidden]) [data-test="segv-b"]',
                            c: 'section:not([hidden]) [data-test="segv-c"]',
                        },
                        relations: [
                            { description: 'first tab, bottom-left square', left: 'a.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'first tab, bottom-right square', left: 'a.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, top-left square', left: 'b.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, top-right square', left: 'b.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, bottom-right square', left: 'b.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'middle tab, bottom-left square', left: 'b.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, top-left square', left: 'c.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, top-right square', left: 'c.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'first tab, the two top corners equal', left: 'a.borderTopLeftRadius', op: '==', right: 'a.borderTopRightRadius', tolerance: 0 },
                            { description: 'last tab, the two bottom corners equal', left: 'c.borderBottomLeftRadius', op: '==', right: 'c.borderBottomRightRadius', tolerance: 0 },
                            { description: 'first and last tabs, the same outer radius', left: 'a.borderTopLeftRadius', op: '==', right: 'c.borderBottomRightRadius', tolerance: 0 },
                        ],
                    },
                ],
            },
            // #1779: the radius token reaches the corners it names, set by a container, in every theme.
            'tabs-tab-radius': {
                composition: [
                    {
                        description: 'segmented, --pdx-tab-radius: 0 — every corner is square',
                        parent: 'section:not([hidden]) [data-test="seg0"]',
                        children: { a: 'section:not([hidden]) [data-test="seg0-a"]', c: 'section:not([hidden]) [data-test="seg0-c"]' },
                        relations: [
                            { description: 'first tab, top-left 0', left: 'a.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'first tab, bottom-left 0', left: 'a.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, top-right 0', left: 'c.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, bottom-right 0', left: 'c.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                        ],
                    },
                    {
                        description: 'segmented, --pdx-tab-radius: 12px — the outer corners are 12px, the inner ones 0',
                        parent: 'section:not([hidden]) [data-test="seg12"]',
                        children: { a: 'section:not([hidden]) [data-test="seg12-a"]', c: 'section:not([hidden]) [data-test="seg12-c"]' },
                        relations: [
                            { description: 'first tab, top-left 12', left: 'a.borderTopLeftRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'first tab, bottom-left 12', left: 'a.borderBottomLeftRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'first tab, top-right 0', left: 'a.borderTopRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'last tab, top-right 12', left: 'c.borderTopRightRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'last tab, bottom-right 12', left: 'c.borderBottomRightRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'last tab, bottom-left 0', left: 'c.borderBottomLeftRadius', op: '==', right: '0', tolerance: 0 },
                        ],
                    },
                    {
                        description: 'pills, --pdx-tab-radius: 0 — the tab and the group are square',
                        parent: 'section:not([hidden]) [data-test="pills0"]',
                        children: { list: 'section:not([hidden]) [data-test="pills0-list"]', tab: 'section:not([hidden]) [data-test="pills0-b"]' },
                        relations: [
                            { description: 'the tab, top-left 0', left: 'tab.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'the tab, bottom-right 0', left: 'tab.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'the group, top-left 0', left: 'list.borderTopLeftRadius', op: '==', right: '0', tolerance: 0 },
                            { description: 'the group, bottom-right 0', left: 'list.borderBottomRightRadius', op: '==', right: '0', tolerance: 0 },
                        ],
                    },
                    {
                        description: 'pills, --pdx-tab-radius: 12px — the tab and the group are 12px',
                        parent: 'section:not([hidden]) [data-test="pills12"]',
                        children: { list: 'section:not([hidden]) [data-test="pills12-list"]', tab: 'section:not([hidden]) [data-test="pills12-b"]' },
                        relations: [
                            { description: 'the tab, top-left 12', left: 'tab.borderTopLeftRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'the tab, bottom-right 12', left: 'tab.borderBottomRightRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'the group, top-left 12', left: 'list.borderTopLeftRadius', op: '==', right: '12', tolerance: 0 },
                            { description: 'the group, bottom-right 12', left: 'list.borderBottomRightRadius', op: '==', right: '12', tolerance: 0 },
                        ],
                    },
                ],
            },
            // #1779: `full` — the list spans the box, and the tabs share it equally.
            'tabs-full': {
                composition: [
                    {
                        description: 'segmented full: the tabs fill the list, which fills the box, in equal shares',
                        parent: 'section:not([hidden]) [data-test="full-box"]',
                        children: {
                            box: 'section:not([hidden]) [data-test="full-box"]',
                            list: 'section:not([hidden]) [data-test="segf-list"]',
                            a: 'section:not([hidden]) [data-test="segf-a"]',
                            b: 'section:not([hidden]) [data-test="segf-b"]',
                            c: 'section:not([hidden]) [data-test="segf-c"]',
                        },
                        relations: [
                            { description: 'the list is as wide as the box', left: 'list.width', op: '==', right: 'box.width', tolerance: 1 },
                            { description: 'the tabs\' widths, less the borders they share, sum to the list\'s', left: 'a.width + b.width + c.width - b.borderLeftWidth - c.borderLeftWidth', op: '==', right: 'list.width', tolerance: 1 },
                            { description: 'a and b share equally', left: 'a.width', op: '==', right: 'b.width', tolerance: 1 },
                            { description: 'b and c share equally', left: 'b.width', op: '==', right: 'c.width', tolerance: 1 },
                        ],
                    },
                    {
                        description: 'line full: the tabs span the list in equal shares',
                        parent: 'section:not([hidden]) [data-test="full-box"]',
                        children: {
                            list: 'section:not([hidden]) [data-test="linef-list"]',
                            a: 'section:not([hidden]) [data-test="linef-a"]',
                            b: 'section:not([hidden]) [data-test="linef-b"]',
                            c: 'section:not([hidden]) [data-test="linef-c"]',
                        },
                        relations: [
                            { description: 'the first tab starts at the list\'s left', left: 'a', op: 'flush-left', right: 'list' },
                            { description: 'the last tab ends at the list\'s right', left: 'c', op: 'flush-right', right: 'list' },
                            { description: 'a and b share equally', left: 'a.width', op: '==', right: 'b.width', tolerance: 1 },
                            { description: 'b and c share equally', left: 'b.width', op: '==', right: 'c.width', tolerance: 1 },
                        ],
                    },
                ],
                states: [
                    {
                        description: 'full is the custom state :state(full)',
                        selector: 'section:not([hidden]) [data-test="segf-list"]',
                        trigger: 'attribute',
                        customState: { host: 'section:not([hidden]) [data-test="segf"]', name: 'full' },
                        changes: {},
                    },
                ],
            },
        },
        // M3's 3dp active indicator. material.css draws it as the animated `.pdx-tab-indicator`, not
        // as a border-bottom on the active `.pdx-tab` (a border there would add a second line above
        // it), so the rule measures the indicator, which only the custom element creates.
        themeOverrides: {
            material: {
                'tabs-basic': {
                    standalone: [
                        {
                            selector: 'section:not([hidden]) [data-test="tablist"] .pdx-tab-indicator',
                            description: 'material: the active indicator is shown',
                            display: { op: 'is', value: 'block' },
                        },
                        {
                            selector: 'section:not([hidden]) [data-test="tablist"] .pdx-tab-indicator',
                            description: 'material: the active indicator is 3px thick (M3 3dp)',
                            height: { op: '>=', value: 3, tolerance: 0 },
                        },
                        {
                            // The CSS-only tabs draw their indicator as a shadow on the active tab;
                            // with the element there, that would be a second line.
                            selector: 'section:not([hidden]) [data-test="tab-two"]',
                            description: 'material: with the indicator element, the active tab draws no line of its own',
                            boxShadow: { op: 'is', value: 'none' },
                        },
                    ],
                },
                // In a scrolling strip the indicator is drawn inside it: hung below, the scroller clipped it.
                'tabs-narrow': {
                    composition: [
                        {
                            description: 'material, scrolling strip: the active indicator is inside the strip, under the active tab',
                            parent: 'section:not([hidden]) [data-test="tablist-narrow"]',
                            children: {
                                strip: 'section:not([hidden]) [data-test="tablist-narrow"]',
                                indicator: 'section:not([hidden]) [data-test="tablist-narrow"] .pdx-tab-indicator',
                                active: 'section:not([hidden]) [data-test="tabn-last"]',
                            },
                            relations: [
                                { description: 'indicator bottom within the strip', left: 'indicator.bottom', op: '<=', right: 'strip.bottom', tolerance: 1 },
                                { description: 'indicator starts under the active tab', left: 'indicator.left', op: '==', right: 'active.left', tolerance: 2 },
                            ],
                        },
                    ],
                },
            },
        },
    },

    // ── Dim. 2: axe-core (WCAG) ──
    // Pattern WAI-ARIA tabs completo applicato in rAF: tablist/tab/tabpanel roles,
    // aria-selected, aria-controls/labelledby, aria-orientation. Every tab has text →
    // an accessible name. No disableRules: no known false positive.
    a11y: {
        scenarios: ['tabs-basic', 'tabs-bordered', 'tabs-two-instances', 'tabs-nested', 'tabs-edit', 'tabs-segmented', 'tabs-tab-radius', 'tabs-full', 'tabs-closable'],
    },

    // ── Dim. 3: style isolation ──
    // Target the bordered tablist: it has a geometric box (border + radius lg) measurable under
    // hostile CSS. skipHeight: the height of the tabs/panels is content-driven (the theme's and the
    // host's font/line-height) → it is not a clean invariant across platforms. radius/border/width stay
    // asserted as the real guarantee of immunity. A 10px tolerance, as in tab.manifest/toolbar.
    isolation: {
        scenario: 'tabs-bordered',
        targets: [
            { selector: 'section:not([hidden]) [data-test="tabs-bordered"]', tolerancePx: 10, skipHeight: true },
        ],
    },

    // ── Dim. 4: keyboard (WAI-ARIA roving — pattern 'tabs') ──
    // focusGroup needs an ALREADY focused member to navigate → initialFocus on the ACTIVE tab
    // ("two", the only one with tabindex=0 after activate). With activation=automatic (the default)
    // the focus activates the tab → aria-selected="true". Home goes to the first, End to the last.
    // The segmented scenario (#1779): its keys are focusGroup's, as in every variant, and it holds a
    // horizontal and a vertical strip. Tab leaves the first strip for its active panel (tabindex 0, no
    // focusable content) and then reaches the second strip's active tab, whose arrows are Up and Down.
    keyboard: {
        scenario: 'tabs-segmented',
        initialFocus: 'section:not([hidden]) [data-test="seg-two"]',
        steps: [
            {
                key: 'ArrowRight',
                expectFocus: 'section:not([hidden]) [data-test="seg-three"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="seg-three"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'ArrowLeft',
                expectFocus: 'section:not([hidden]) [data-test="seg-two"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="seg-two"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'Home',
                expectFocus: 'section:not([hidden]) [data-test="seg-one"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="seg-one"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'End',
                expectFocus: 'section:not([hidden]) [data-test="seg-three"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="seg-three"]', name: 'aria-selected', value: 'true' },
            },
            {
                // wrap: true — past the last tab, the first.
                key: 'ArrowRight',
                expectFocus: 'section:not([hidden]) [data-test="seg-one"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="seg-one"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'Tab',
                expectFocus: 'section:not([hidden]) [data-test="seg-panel-one"]',
            },
            {
                key: 'Tab',
                expectFocus: 'section:not([hidden]) [data-test="segv-b"]',
            },
            {
                key: 'ArrowDown',
                expectFocus: 'section:not([hidden]) [data-test="segv-c"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="segv-c"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'ArrowUp',
                expectFocus: 'section:not([hidden]) [data-test="segv-b"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="segv-b"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'Home',
                expectFocus: 'section:not([hidden]) [data-test="segv-a"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="segv-a"]', name: 'aria-selected', value: 'true' },
            },
            {
                key: 'End',
                expectFocus: 'section:not([hidden]) [data-test="segv-c"]',
                expectAttr: { selector: 'section:not([hidden]) [data-test="segv-c"]', name: 'aria-selected', value: 'true' },
            },
        ],
    },

    // ── Dim. 5: visual regression (Docker) ──
    // basic (indicator + the active tab, per theme) + bordered (the container box/border, per theme).
    visual: {
        scenarios: ['tabs-basic', 'tabs-bordered', 'tabs-edit', 'tabs-segmented', 'tabs-full', 'tabs-pills'],
        // The ACTIVE tab, not the first: a tablist uses a roving tabindex, so tabbing into the
        // group lands on whichever tab is selected — here 'two'. Pointing at 'one' made the run
        // fail its own toBeFocused check, which is what that check is for.
        // The segmented ring is drawn around a filled tab, whose fill would hide one drawn inside it.
        focus: [
            { scenario: 'tabs-basic', selector: 'section:not([hidden]) [data-test="tab-two"]' },
            { scenario: 'tabs-segmented', selector: 'section:not([hidden]) [data-test="seg-two"]' },
        ],
    },
};

export default tabs;
