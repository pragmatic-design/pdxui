// The playground runs user code with `new Function` on the site's own origin.
//
// The only sources are edits in the Code Editor and examples bundled with the site.
// A link selects a fixed entry in two Maps. Neither a URL nor the source displayed
// in the gallery may supply the code, a module path or a property on an object.
//
// The safety is therefore an INVARIANT, not a property of the code. The single most obvious feature
// to add — "share this snippet" via the URL, which every playground has — would break it, and in
// breaking it would turn `new Function` on the site's own origin into a same-origin XSS reachable by
// sending someone a link. Nothing warned about that, and nothing failed if you did it.
//
// This is the thing that fails. If sharing is wanted, the answer is not to sanitise the snippet: it
// is to execute on a separate origin, the way CodePen and JSFiddle do. That is written at the
// `new Function` call site too, so it is read by whoever is about to add it.
//
// It lives in core because packages/site has no suite of its own — the same reason docs-imports and
// the design-token checks are here.
//
// The preview is a frame (playground-frame.ts), a build of its own so that core's every export, which
// a snippet may import, loads with the playground and not with every page. The page hands it the
// textarea's source by `postMessage`. That is the one message channel allowed, and only between the
// two: each side accepts a message only from the other window, on the site's own origin. A listener
// that checks less would let another frame or tab hand the frame code to run.

import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SITE = join(__dirname, '..', '..', 'site', 'src');
const GUARDED = [
    join(SITE, 'routes', 'playground.pdx'),
    join(SITE, 'lib', 'playground-compile.ts'),
    join(SITE, 'lib', 'playground-frame.ts'),
    join(SITE, 'lib', 'playground-codegen.ts'),
    join(SITE, 'lib', 'playground-default.ts'),
    join(SITE, 'lib', 'pg-example.pdx'),
    join(SITE, 'lib', 'playground-example.ts'),
    join(SITE, 'lib', 'playground-hints.ts'),
];

/** Each file that listens for messages, and the window whose messages alone it accepts. */
const LISTENERS: [string, RegExp][] = [
    // The page hears only the frame it holds.
    [GUARDED[0], /e\.source\s*!==\s*frameRef\.contentWindow/],
    // The frame hears only the page that holds it.
    [GUARDED[2], /e\.source\s*!==\s*window\.parent/],
];

/**
 * Ways source could arrive from somewhere other than the textarea. Each is a real channel, not a
 * keyword: a URL, browser storage, another frame, the referrer, or base64 hiding one of those.
 */
const EXTERNAL_INPUT: [string, RegExp][] = [
    ['the URL', /\blocation\s*\.\s*(search|hash|href|pathname)/],
    ['the URL', /\bwindow\s*\.\s*location\b/],
    ['query parameters', /\bURLSearchParams\b/],
    ['a parsed URL', /\bnew\s+URL\s*\(/],
    ['localStorage', /\blocalStorage\b/],
    ['sessionStorage', /\bsessionStorage\b/],
    ['the referrer', /\bdocument\s*\.\s*referrer\b/],
    ['base64, which usually carries one of the above', /\batob\s*\(/],
    ['the network', /\bfetch\s*\(/],
];

/** A mention in a comment is not a read — and this file's own warning names several of them. */
function codeLines(text: string): { n: number; line: string }[] {
    return text.split(/\r?\n/)
        .map((line, i) => ({ n: i + 1, line }))
        .filter(({ line }) => {
            const t = line.trim();
            return t !== '' && !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*') && !t.startsWith('<!--');
        });
}

describe('the playground compiles only bundled examples and local edits', () => {
    it('finds the files it is guarding', () => {
        // A renamed or moved playground must break this test, not silently pass it.
        for (const f of GUARDED) expect(existsSync(f), f).toBe(true);
    });

    it('reads edits from the Code Editor', () => {
        // The positive half: if this stops being true the guard below is guarding nothing.
        const pdx = readFileSync(GUARDED[0], 'utf-8');
        expect(pdx).toMatch(/sourceText\s*=\s*e\.target\.value/);
    });

    it('selects built-in sources only through the two build-time maps', () => {
        const lookup = readFileSync(join(SITE, 'lib', 'playground-example.ts'), 'utf-8');
        expect(lookup).toContain("import('virtual:pdx-samples')");
        expect(lookup).toContain('catalog.get(group)');
        expect(lookup).toContain('(await load()).default.get(name)');
        expect(lookup).not.toMatch(/import\(\s*[^'"]/);
        const route = readFileSync(GUARDED[0], 'utf-8');
        expect(route).toContain('exampleFor(key)');
        expect(route).toContain('sourceText = example.source');
    });

    it('takes source from no external input', () => {
        const found: string[] = [];
        for (const file of GUARDED) {
            const name = file.split(/[\\/]/).pop()!;
            for (const { n, line } of codeLines(readFileSync(file, 'utf-8'))) {
                for (const [what, re] of EXTERNAL_INPUT) {
                    if (re.test(line)) found.push(`${name}:${n} reads ${what} — ${line.trim()}`);
                }
            }
        }
        expect(
            found,
            'the playground executes its source with new Function on the site origin. Source from ' +
            'anywhere but the textarea makes that a same-origin XSS. To add sharing, run the snippet ' +
            'on a SEPARATE origin instead.',
        ).toEqual([]);
    });

    it('hears messages only between the page and its frame, on the site\'s origin', () => {
        const MESSAGE_LISTENER = /\baddEventListener\s*\(\s*['"`]message['"`]/;
        const listening = GUARDED.filter((f) => codeLines(readFileSync(f, 'utf-8')).some(({ line }) => MESSAGE_LISTENER.test(line)));
        // A file that starts listening must be added to LISTENERS with its check, not slip past it.
        expect(listening.map((f) => f.split(/[\\/]/).pop())).toEqual(LISTENERS.map(([f]) => f.split(/[\\/]/).pop()));
        for (const [file, source] of LISTENERS) {
            const code = readFileSync(file, 'utf-8');
            const name = file.split(/[\\/]/).pop();
            expect(code, `${name} accepts a message without checking which window sent it`).toMatch(source);
            expect(code, `${name} accepts a message from another origin`).toMatch(/e\.origin\s*!==\s*location\.origin/);
        }
        // The page posts the source to the frame alone, and to the site's origin alone.
        expect(readFileSync(GUARDED[0], 'utf-8')).toMatch(/postMessage\(message,\s*location\.origin\)/);
    });

    it('the frame compiles only what the page sends', () => {
        // The positive half for the frame, as `sourceText = e.target.value` is for the page.
        const frame = readFileSync(GUARDED[2], 'utf-8');
        expect(frame).toMatch(/compilePdx\(message\.src, message\.group\)/);
    });

    it('still executes with new Function — the reason the rule exists', () => {
        // If the execution model changes, this test's premise changes with it and it should be
        // rewritten rather than left asserting a rule that no longer protects anything.
        expect(readFileSync(GUARDED[1], 'utf-8')).toContain('new Function');
    });

    it('says all of this at the call site, not only here', () => {
        // A rule a reader has to already know is not a rule. The next person to add sharing opens
        // playground-compile.ts, not this file.
        const compile = readFileSync(GUARDED[1], 'utf-8');
        expect(compile).toMatch(/separate origin/i);
    });
});
