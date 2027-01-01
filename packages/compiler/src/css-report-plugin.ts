// A build's report of the CSS rules that can match nothing in the app (compiler/css-liveness.ts).
//
// Asked for with `pdx({ cssReport: true })`. The build is the same build: no rule is removed and no
// stylesheet is changed. Beside the app it writes `pdx-css-report.json`, and it says the totals on the
// console:
//
//   dead      the rules no string of the app can match, and what the stylesheets would weigh less
//             without them, each file compressed again whole;
//   held      the rules kept only because a class is built from the bare `pdx-` prefix somewhere, and
//             what would go with them on top;
//   producers the places that build such a class, with what the templates give each: the values
//             written out, the uses bound to something the compiler cannot read, the uses that leave
//             the component's default. A producer is closed when every use can be read, and a held
//             rule can only be let go when every producer in the app is closed.
//
// It runs after the stylesheets are emitted, minified and keyed, on the whole bundle: the scripts and
// the pages of the app are the one place where everything it can write is in a single text.

import type { Plugin } from 'vite';
import { cssLiveness, writableNames, type CssLiveness } from './compiler/css-liveness';
import { attributeReadings, type AttributeReadings, type ClassProducer } from './part-imports';
import { removeHtmlComments } from './text-scan';

/** The report's file, beside the app's `index.html`. */
export const CSS_REPORT_FILE = 'pdx-css-report.json';

/** What the app gives one producer. */
export interface ProducerUse extends ClassProducer {
    /** Whether the component is in the app at all. */
    inApp: boolean;
    /** What the templates the compiler read give the prop; absent for a name that comes from data. */
    uses?: AttributeReadings;
    /** Whether every value that can reach it is known. */
    closed: boolean;
    /** Why it is not, in words. */
    open?: string;
}

export interface CssReport extends CssLiveness {
    producers: ProducerUse[];
    /** Whether the app carries core's transitions, whose class is the transition's name. */
    transitions: { inApp: boolean; traced: false };
    /** What the reading does not see, for whoever reads the numbers. */
    notRead: string[];
}

const NOT_READ = [
    'A name that arrives from outside the scripts: HTML a server writes, content an editor holds, a class that comes with the data.',
    'A name joined from parts by a function (`[a, b].join("-")`): only a string that ends in a dash before a `+` or a `${` is read as the start of one.',
    'The values of attributes: a rule for `[size="lg"]` is kept when `size` is written, whatever its values.',
    'The names of transitions (`pdx-` and the name, written by core and the router): not traced yet, so a held rule is held by them too.',
];

function textOf(source: string | Uint8Array): string {
    return typeof source === 'string' ? source : new TextDecoder().decode(source);
}

/** Whether a producer's values are all known, and why not. */
function judge(producer: ClassProducer, inApp: boolean, uses: AttributeReadings | undefined): Pick<ProducerUse, 'closed' | 'open'> {
    if (!inApp) return { closed: true };
    if (!producer.prop) return { closed: false, open: `the name comes from data (${producer.data ?? 'a value'}), which no template writes` };
    if (!uses || uses.literals.length + uses.unread + uses.absent === 0) return { closed: false, open: 'the component is in the app and no template the compiler read writes it: it is created by code' };
    if (uses.unread > 0) return { closed: false, open: `${uses.unread} use(s) bind \`${producer.prop}\` to a value the compiler cannot read` };
    return { closed: true };
}

export function cssReportPlugin(producers: () => readonly ClassProducer[]): Plugin {
    /** tag → what every template read so far gives its prop. */
    const seen = new Map<string, AttributeReadings>();
    return {
        name: 'pragmatic-pdx-css-report',
        enforce: 'pre',
        apply: 'build',
        buildStart() {
            seen.clear();
        },
        // Every `.pdx` the build reads, before it is compiled: its markup as the author wrote it.
        transform(code, id) {
            if (!id.split('?')[0].endsWith('.pdx')) return null;
            const markup = removeHtmlComments(code);
            for (const producer of producers()) {
                if (!producer.prop || !markup.includes(`<${producer.tag}`)) continue;
                const read = attributeReadings(markup, producer.tag, producer.prop);
                const all = seen.get(producer.tag) ?? { literals: [], unread: 0, absent: 0 };
                for (const value of read.literals) if (!all.literals.includes(value)) all.literals.push(value);
                all.unread += read.unread;
                all.absent += read.absent;
                seen.set(producer.tag, all);
            }
            return null;
        },
        generateBundle: {
            order: 'post',
            handler(_options, bundle) {
                const stylesheets: string[] = [];
                let script = '';
                for (const file of Object.values(bundle)) {
                    if (file.type === 'chunk') script += file.code + '\n';
                    else if (file.fileName.endsWith('.css')) stylesheets.push(textOf(file.source));
                    else if (file.fileName.endsWith('.html')) script += textOf(file.source) + '\n';
                }
                if (!stylesheets.length) return;
                const names = writableNames(script);
                const report: CssReport = {
                    ...cssLiveness(stylesheets, names),
                    producers: producers().map((producer) => {
                        const inApp = names.tokens.has(producer.tag);
                        const uses = producer.prop ? seen.get(producer.tag) : undefined;
                        return { ...producer, inApp, ...(uses ? { uses } : {}), ...judge(producer, inApp, uses) };
                    }),
                    transitions: { inApp: names.tokens.has('pdx-enter-from') || names.tokens.has('pdx-exit-from'), traced: false },
                    notRead: NOT_READ,
                };
                this.emitFile({ type: 'asset', fileName: CSS_REPORT_FILE, source: JSON.stringify(report, null, 2) + '\n' });
                const kb = (bytes: number): string => (bytes / 1024).toFixed(1);
                const open = report.producers.filter((producer) => !producer.closed).length;
                console.log(`[pdx] css report: ${report.rules} rules in ${report.stylesheets} stylesheet(s), ${kb(report.gzip)} KB gzip · `
                    + `dead ${report.dead.rules} rules, ${kb(report.dead.gzipSaved)} KB · `
                    + `held by a class built from pdx- ${report.held.rules} rules, ${kb(report.held.gzipSaved)} KB more `
                    + `(${open} open producer(s)${report.transitions.inApp ? ', transitions not traced' : ''}) → ${CSS_REPORT_FILE}`);
            },
        },
    };
}
