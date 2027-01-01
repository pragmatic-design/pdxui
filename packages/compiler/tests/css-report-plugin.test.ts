// `pdx({ cssReport: true })` writes, beside a build, what can be said of its CSS rules
// (css-report-plugin.ts): it reads the bundle, changes nothing in it, and says of each place that
// builds a class from the bare prefix whether every value that reaches it is known.

import { describe, it, expect, vi } from 'vitest';
import { CSS_REPORT_FILE, cssReportPlugin, type CssReport, type CssReportOptions } from '../src/css-report-plugin';
import { attributeReadings, type ClassProducer } from '../src/part-imports';

type File = { type: 'chunk' | 'asset'; fileName: string; code?: string; source?: string };

const PRODUCERS: ClassProducer[] = [
    { tag: 'pdx-split-button', sink: '.pdx-split-primary', prop: 'variant', default: 'primary' },
    { tag: 'pdx-bulk-actions', sink: '[data-part="action"]', data: 'actions[].tone', else: 'pdx-ghost' },
];

/** Run the plugin over `templates` and a bundle; the report it emits, and the bundle as it left it. */
function report(templates: Record<string, string>, files: File[], producers = PRODUCERS, options: CssReportOptions = { report: true }): { report: CssReport | null; bundle: Record<string, File> } {
    const plugin = cssReportPlugin(() => producers, options);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    (plugin.buildStart as () => void)();
    for (const [id, code] of Object.entries(templates)) (plugin.transform as (code: string, id: string) => null)(code, id);
    const bundle = Object.fromEntries(files.map((file) => [file.fileName, file]));
    let emitted: string | null = null;
    const hook = plugin.generateBundle as { handler: (this: unknown, options: unknown, bundle: Record<string, File>) => void };
    hook.handler.call({ emitFile: (file: { fileName: string; source: string }) => { if (file.fileName === CSS_REPORT_FILE) emitted = file.source; } }, {}, bundle);
    log.mockRestore();
    return { report: emitted === null ? null : JSON.parse(emitted) as CssReport, bundle };
}

const css = (source: string): File => ({ type: 'asset', fileName: 'assets/app.css', source });
const js = (code: string): File => ({ type: 'chunk', fileName: 'assets/app.js', code });

describe('what a template gives a prop', () => {
    it('is read as the values it writes out, the uses it binds, and the uses that leave it', () => {
        const markup = `<pdx-split-button variant="outline"></pdx-split-button><pdx-split-button :variant="'ghost'" />
            <pdx-split-button :variant="kind"></pdx-split-button><pdx-split-button label="x"></pdx-split-button>
            <pdx-split-button variant="outline" @variant-change="go"></pdx-split-button><pdx-other variant="x"></pdx-other>`;
        expect(attributeReadings(markup, 'pdx-split-button', 'variant')).toEqual({ literals: ['outline', 'ghost'], unread: 1, absent: 1 });
    });
});

describe('the report of a build', () => {
    it('is written beside the app and leaves every file of the bundle as it was', () => {
        const sheet = '.pdx-a{color:red}.pdx-gone{color:blue}';
        const code = 'el.className="pdx-a";';
        const { report: r, bundle } = report({}, [css(sheet), js(code)]);
        expect(r).toMatchObject({ stylesheets: 1, rules: 2, barePrefix: false, dead: { rules: 1 }, held: { rules: 0 } });
        expect(r!.dead.names[0].name).toBe('.pdx-gone');
        expect(bundle['assets/app.css'].source).toBe(sheet);
        expect(bundle['assets/app.js'].code).toBe(code);
    });

    it('reads the pages of the app too: a class only its HTML writes is not dead', () => {
        const { report: r } = report({}, [css('.pdx-splash{a:b}'), js('x=1;'), { type: 'asset', fileName: 'index.html', source: '<div class="pdx-splash"></div>' }]);
        expect(r!.dead.rules).toBe(0);
    });

    it('writes nothing for a build with no stylesheet', () => {
        expect(report({}, [js('x=1;')]).report).toBeNull();
    });
});

describe('a place that builds a class from the bare prefix', () => {
    const sheet = css('.pdx-danger{a:b}');

    it('is closed when every template that writes the component writes the prop out, or leaves it', () => {
        const { report: r } = report(
            { '/app/a.pdx': '<template><pdx-split-button variant="outline"></pdx-split-button><pdx-split-button></pdx-split-button></template>' },
            [sheet, js('define("pdx-split-button");el.className="pdx-"+v;')],
        );
        const producer = r!.producers.find((p) => p.tag === 'pdx-split-button')!;
        expect(producer).toMatchObject({ inApp: true, closed: true, uses: { literals: ['outline'], unread: 0, absent: 1 } });
        // The class is still held: a closed producer is what a removal would need, not a removal.
        expect(r!.held.rules).toBe(1);
    });

    it('is open when a use binds the prop to something the compiler cannot read, and says so', () => {
        const { report: r } = report(
            { '/app/a.pdx': '<template><pdx-split-button :variant="kind"></pdx-split-button></template>' },
            [sheet, js('define("pdx-split-button");el.className="pdx-"+v;')],
        );
        const producer = r!.producers.find((p) => p.tag === 'pdx-split-button')!;
        expect(producer.closed).toBe(false);
        expect(producer.open).toContain('1 use(s) bind `variant`');
    });

    it('is open when the component is in the app and no template read writes it', () => {
        const { report: r } = report({}, [sheet, js('document.createElement("pdx-split-button");el.className="pdx-"+v;')]);
        expect(r!.producers.find((p) => p.tag === 'pdx-split-button')).toMatchObject({ inApp: true, closed: false });
    });

    it('is open when the name comes from data, and closed when the component is not in the app', () => {
        const inApp = report({}, [sheet, js('define("pdx-bulk-actions");el.className="pdx-"+t;')]).report!;
        expect(inApp.producers.find((p) => p.tag === 'pdx-bulk-actions')).toMatchObject({ inApp: true, closed: false });
        const absent = report({}, [sheet, js('x=1;')]).report!;
        expect(absent.producers.every((p) => !p.inApp && p.closed)).toBe(true);
        // With no producer in the app nothing builds a class from the bare prefix: the rule is dead.
        expect(absent).toMatchObject({ barePrefix: false, dead: { rules: 1 }, held: { rules: 0 } });
    });

    it('is not read from a comment of the template', () => {
        const { report: r } = report(
            { '/app/a.pdx': '<template><!-- <pdx-split-button :variant="kind"> --><pdx-split-button variant="ghost"></pdx-split-button></template>' },
            [sheet, js('define("pdx-split-button");el.className="pdx-"+v;')],
        );
        expect(r!.producers.find((p) => p.tag === 'pdx-split-button')!.uses).toEqual({ literals: ['ghost'], unread: 0, absent: 0 });
    });
});

describe('a build asked to remove its dead rules', () => {
    const sheet = '.pdx-a{color:red}.app-gone{color:blue}.pdx-danger{color:green}.cms-title{color:black}';
    const code = 'el.className="pdx-a";x="pdx-"+tone;';

    it('ships its stylesheets without them, keeps what is held, and touches no script', () => {
        const { bundle, report: r } = report({}, [css(sheet), js(code)], PRODUCERS, { remove: true });
        expect(bundle['assets/app.css'].source).toBe('.pdx-a{color:red}.pdx-danger{color:green}');
        expect(bundle['assets/app.js'].code).toBe(code);
        // Removing is not reporting: no file is written unless the report is asked for too.
        expect(r).toBeNull();
    });

    it('keeps the names the app declares', () => {
        const { bundle } = report({}, [css(sheet), js(code)], PRODUCERS, { remove: { keep: ['cms-*'] } });
        expect(bundle['assets/app.css'].source).toBe('.pdx-a{color:red}.pdx-danger{color:green}.cms-title{color:black}');
    });

    it('reports what it found before it removed, when both are asked for', () => {
        const { bundle, report: r } = report({}, [css(sheet), js(code)], PRODUCERS, { report: true, remove: true });
        expect(r).toMatchObject({ rules: 4, dead: { rules: 2 }, held: { rules: 1 }, removed: 2 });
        expect(bundle['assets/app.css'].source).toBe('.pdx-a{color:red}.pdx-danger{color:green}');
    });

    it('leaves a build that asks for neither exactly as it was', () => {
        const { bundle, report: r } = report({}, [css(sheet), js(code)], PRODUCERS, {});
        expect(bundle['assets/app.css'].source).toBe(sheet);
        expect(r).toBeNull();
    });
});
