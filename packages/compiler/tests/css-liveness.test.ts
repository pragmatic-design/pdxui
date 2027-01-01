// Which rules of an app's CSS can match nothing in it, read from the app's own scripts
// (compiler/css-liveness.ts). Three verdicts: named, held by a class built from the bare prefix, dead.
// The cases that matter most are the ones that must NOT be called dead.

import { describe, it, expect } from 'vitest';
import { cssLiveness, judgeRules, keptNames, selectorVerdict, withoutDeadRules, withoutRules, writableNames } from '../src/compiler/css-liveness';

const verdicts = (css: string, script: string) => judgeRules(css, writableNames(script)).map((rule) => `${css.slice(rule.start, css.indexOf('{', rule.start)).trim()} → ${rule.verdict}`);

describe('a name the scripts can write', () => {
    it('is one written as it is, or one a string that ends in a dash can begin', () => {
        const script = `el.className = "pdx-card"; x = 'pdx-alert-' + kind; y = "danger"; z = \`pdx-badge-\${tone} lg\`; w = "soft";`;
        expect(verdicts('.pdx-card{a:b}.pdx-alert-danger{a:b}.pdx-badge-soft{a:b}.pdx-gone{a:b}', script)).toEqual([
            '.pdx-card → named', '.pdx-alert-danger → named', '.pdx-badge-soft → named', '.pdx-gone → dead',
        ]);
    });

    it('is built from a start found in the middle of a string too', () => {
        // The class follows another in the same literal: the start is not at the string's beginning.
        const script = 'el.className = `pdx-btn pdx-size-${size}`; s = "lg";';
        expect(verdicts('.pdx-size-lg{a:b}', script)).toEqual(['.pdx-size-lg → named']);
    });

    it('holds every design class when one is built from the bare prefix', () => {
        const bare = `el.className = 'pdx-' + variant;`;
        expect(writableNames(bare).bare).toBe(true);
        // Not even a value no script says is called dead: it can come with the data.
        expect(verdicts('.pdx-danger{a:b}.pdx-never-said{a:b}.app-gone{a:b}', bare)).toEqual([
            '.pdx-danger → held', '.pdx-never-said → held', '.app-gone → dead',
        ]);
        expect(verdicts('.pdx-danger{a:b}', 'el.className = `pdx-${variant}`;')).toEqual(['.pdx-danger → held']);
        expect(verdicts('.pdx-danger{a:b}', `el.className = 'pdx-ghost';`)).toEqual(['.pdx-danger → dead']);
    });
});

describe('a selector', () => {
    const names = writableNames(`"pdx-a" "pdx-b" "pdx-thing" define("pdx-el") "data-part" el.dataset.fooBar = 1; el.ariaExpanded = "true";`);
    const of = (selector: string) => selectorVerdict(selector, names).verdict;

    it('needs every compound of it', () => {
        expect(of('.pdx-a .pdx-b')).toBe('named');
        expect(of('.pdx-a > .pdx-gone')).toBe('dead');
        expect(of('.pdx-a.pdx-gone:hover')).toBe('dead');
    });

    it('needs one alternative of :is, :where, :host and ::slotted', () => {
        expect(of(':is(.pdx-gone, .pdx-a) > span')).toBe('named');
        expect(of(':where(.pdx-gone, pdx-gone-el)')).toBe('dead');
        expect(of(':host(.pdx-gone)')).toBe('dead');
        expect(of(':host')).toBe('named');
        expect(of('::slotted(.pdx-a)')).toBe('named');
    });

    it('does not read :not and :has, which keeps the rule', () => {
        expect(of('.pdx-a:not(.pdx-gone)')).toBe('named');
        expect(of('.pdx-a:has(.pdx-gone)')).toBe('named');
    });

    it('judges a custom element by its tag and leaves the platform\'s own elements', () => {
        expect(of('pdx-el > button')).toBe('named');
        expect(of('pdx-gone-el')).toBe('dead');
        expect(of('button, dialog')).toBe('named');
    });

    it('judges the attributes an author invents, by either of the names a script has for them', () => {
        expect(of('[data-part="x"]')).toBe('named');
        expect(of('[data-foo-bar]')).toBe('named');
        expect(of('[aria-expanded="true"]')).toBe('named');
        expect(of('[data-gone]')).toBe('dead');
        // The platform's own: a dialog the browser opened has `open` with no script naming it.
        expect(of('dialog[open]')).toBe('named');
        expect(of('[hidden]')).toBe('named');
    });

    it('keeps a selector with an escaped name', () => {
        expect(of('.sm\\:pdx-gone')).toBe('named');
    });
});

describe('the rules of a stylesheet', () => {
    const script = '"pdx-a" "pdx-b"';

    it('are read through media, layers and nesting; a nested rule needs what its parents need', () => {
        const css = '@layer x{@media (min-width:1px){.pdx-a{c:d;.pdx-gone{e:f}&:hover{g:h}}.pdx-gone{i:j;.pdx-a{k:l}}}}';
        expect(verdicts(css, script)).toEqual(['.pdx-a → named', '.pdx-gone → dead', '&:hover → named', '.pdx-gone → dead', '.pdx-a → dead']);
    });

    it('leaves keyframes, fonts and other at-rules alone', () => {
        const css = '@keyframes pdx-gone{from{a:b}to{a:c}}@font-face{font-family:x}@property --x{syntax:"*";inherits:false}.pdx-a{a:b}';
        expect(verdicts(css, script)).toEqual(['.pdx-a → named']);
    });

    it('is not misled by a semicolon or a brace inside a value', () => {
        const css = '.pdx-a{background:url("data:image/svg+xml;utf8,<svg>{}</svg>");content:"}"}.pdx-gone{a:b}';
        expect(verdicts(css, script)).toEqual(['.pdx-a → named', '.pdx-gone → dead']);
    });

    it('come out whole, with what is inside them', () => {
        const css = '.pdx-a{c:d}.pdx-gone{i:j;.pdx-a{k:l}}.pdx-b{m:n}';
        const judged = judgeRules(css, writableNames(script));
        expect(withoutRules(css, judged, new Set(['dead'] as const))).toBe('.pdx-a{c:d}.pdx-b{m:n}');
        expect(withoutRules(css, judged, new Set(['held'] as const))).toBe(css);
    });
});

describe('the report', () => {
    it('counts what is dead, and on top of it what the bare prefix holds', () => {
        const css = ['.pdx-a{color:red}.pdx-danger{color:red}.pdx-warning{color:blue}.app-gone{color:green}.app-gone .x{color:green}'];
        const held = cssLiveness(css, writableNames(`"pdx-a"; el.className = 'pdx-' + tone;`));
        expect(held.rules).toBe(5);
        expect(held.barePrefix).toBe(true);
        expect(held.dead.rules).toBe(2);
        expect(held.dead.names).toEqual([{ name: '.app-gone', rules: 2, characters: 47 }]);
        expect(held.held.rules).toBe(2);
        expect(held.held.names.map((n) => n.name)).toEqual(['.pdx-warning', '.pdx-danger']);
        expect(held.dead.gzipSaved).toBeGreaterThan(0);
        expect(held.held.gzipSaved).toBeGreaterThan(0);

        // With no class built from the bare prefix the same rules are dead, and nothing is held.
        const closed = cssLiveness(css, writableNames('"pdx-a";'));
        expect(closed.barePrefix).toBe(false);
        expect(closed.dead.rules).toBe(4);
        expect(closed.held.rules).toBe(0);
    });
});

// What the rest of a built name is cannot be read: a number, a value that comes with the data, a word
// no script says. A name that begins with a start some script leaves open is writable, whatever follows.
describe('a name built from a start, whatever its rest', () => {
    it('is writable when the rest is a number', () => {
        const script = 'const size = large ? 2 : 1; el.className = "density-" + size;';
        expect(verdicts('.density-2{padding:8px}.density-1{padding:4px}.never-used{color:pink}', script)).toEqual([
            '.density-2 → named', '.density-1 → named', '.never-used → dead',
        ]);
    });

    it('is writable when the rest comes with the data and no script says it', () => {
        const script = 'fetch(url).then((r) => r.json()).then((row) => { el.className = "status-" + row.state; cell.classList.add(`tone-${row.tone}`); });';
        expect(verdicts('.status-overdue{a:b}.tone-warm{a:b}.state-overdue{a:b}', script)).toEqual([
            '.status-overdue → named', '.tone-warm → named', '.state-overdue → dead',
        ]);
    });

    it('is writable when the built part is its end: a string that begins with a dash', () => {
        const script = 'el.className = kind + "-panel"; other.className = `${size}-gap`;';
        expect(verdicts('.wide-panel{a:b}.lg-gap{a:b}.wide-board{a:b}', script)).toEqual([
            '.wide-panel → named', '.lg-gap → named', '.wide-board → dead',
        ]);
    });
});

describe('the names HTML does not tell by case', () => {
    it('an attribute is the same attribute however a script writes its name', () => {
        const names = writableNames('el.setAttribute("DATA-MODE", "dark"); el.setAttribute("Aria-Current", "page");');
        expect(selectorVerdict('[data-mode="dark"]', names).verdict).toBe('named');
        expect(selectorVerdict('[aria-current="page"]', names).verdict).toBe('named');
        expect(selectorVerdict('[data-other]', names).verdict).toBe('dead');
    });

    it('a custom element is the same element however a script writes its tag', () => {
        const names = writableNames('document.createElement("APP-CARD");');
        expect(selectorVerdict('app-card > span', names).verdict).toBe('named');
        expect(selectorVerdict('app-other', names).verdict).toBe('dead');
    });

    it('a class is told by case: HTML does tell those apart', () => {
        const names = writableNames('el.className = "Card";');
        expect(selectorVerdict('.Card', names).verdict).toBe('named');
        expect(selectorVerdict('.card', names).verdict).toBe('dead');
    });
});

describe('a stylesheet without its dead rules', () => {
    const names = writableNames('"pdx-a" "pdx-b"');

    it('loses them and nothing else, and says how many', () => {
        const css = '.pdx-a{c:d}.pdx-gone{i:j;.pdx-a{k:l}}.pdx-b{m:n}pdx-gone-el>span{o:p}';
        expect(withoutDeadRules(css, names)).toEqual({ css: '.pdx-a{c:d}.pdx-b{m:n}', removed: 3 });
    });

    it('is the same text when nothing is dead', () => {
        const css = '.pdx-a{c:d}@media print{.pdx-b{m:n}}';
        expect(withoutDeadRules(css, names)).toEqual({ css, removed: 0 });
    });

    it('drops a media or container block left empty, and keeps a layer\'s, which still declares its place', () => {
        const css = '@media (min-width:1px){.pdx-gone{a:b}}@container (width>1px){@media print{.pdx-gone{a:b}}}@layer pdx.layout{.pdx-gone{a:b}}.pdx-a{c:d}';
        expect(withoutDeadRules(css, names).css).toBe('@layer pdx.layout{}.pdx-a{c:d}');
    });

    it('keeps a rule held by a class built from the bare prefix: only what is dead goes', () => {
        const held = writableNames(`"pdx-a"; el.className = 'pdx-' + tone;`);
        const css = '.pdx-a{c:d}.pdx-danger{e:f}.app-gone{g:h}';
        expect(withoutDeadRules(css, held)).toEqual({ css: '.pdx-a{c:d}.pdx-danger{e:f}', removed: 1 });
    });

    it('keeps keyframes and the other at-rules that are not selectors', () => {
        const css = '@keyframes pdx-gone{from{a:b}to{a:c}}@font-face{font-family:x}.pdx-gone{animation:pdx-gone 1s}';
        expect(withoutDeadRules(css, names).css).toBe('@keyframes pdx-gone{from{a:b}to{a:c}}@font-face{font-family:x}');
    });
});

describe('the names an app declares as written', () => {
    const css = '.legacy-banner{a:b}.cms-title{a:b}.cms-body p{a:b}[data-from-server]{a:b}server-widget{a:b}.pdx-gone{a:b}';
    const withKeep = (keep: Parameters<typeof keptNames>[0]) => ({ ...writableNames('x=1;'), kept: keptNames(keep) });

    it('are none by default: every name no script says is dead', () => {
        expect(withoutDeadRules(css, writableNames('x=1;'))).toEqual({ css: '', removed: 6 });
    });

    it('are kept as they are, by their start, or by a pattern', () => {
        const names = withKeep(['.legacy-banner', 'cms-*', '[data-from-server]', /^server-/]);
        expect(withoutDeadRules(css, names)).toEqual({ css: '.legacy-banner{a:b}.cms-title{a:b}.cms-body p{a:b}[data-from-server]{a:b}server-widget{a:b}', removed: 1 });
    });

    it('are tested afresh each time, whatever flags the pattern has', () => {
        const kept = keptNames([/^cms-/g]);
        expect([kept('cms-a'), kept('cms-b'), kept('cms-c')]).toEqual([true, true, true]);
        expect(kept('other')).toBe(false);
    });
});

// A block left empty is dropped where it IS one: found by reading the stylesheet's structure, never by
// looking for the text of an empty block, which a string or a comment can hold.
describe('what the removal leaves untouched', () => {
    const names = writableNames('document.body.className = "example"; el.className = "card";');

    it('a string that holds the text of an empty block', () => {
        const kept = '.example:before{content:"@media print{}"}';
        expect(withoutDeadRules(kept + '.never-used{color:pink}', names)).toEqual({ css: kept, removed: 1 });
        const url = '.example{background:url("data:image/svg+xml,@supports (x:y){}")}';
        expect(withoutDeadRules('.never-used{color:pink}' + url, names)).toEqual({ css: url, removed: 1 });
    });

    it('a comment that holds one, and an empty block the author wrote', () => {
        const css = '/* @media print{} */.example{a:b}@media print{}';
        expect(withoutDeadRules(css + '.never-used{color:pink}', names)).toEqual({ css, removed: 1 });
    });

    it('a block emptied inside a rule that stays goes, and the rule keeps its declarations', () => {
        const css = '.card{color:red;@media print{.never-used{color:pink}}@media screen{color:blue}}';
        expect(withoutDeadRules(css, names)).toEqual({ css: '.card{color:red;@media screen{color:blue}}', removed: 1 });
    });

    it('blocks emptied one inside the other go together, up to the first that still holds something', () => {
        const css = '@layer base{@supports (display:grid){@media print{.never-used{a:b}}}.example{c:d}}';
        expect(withoutDeadRules(css, names)).toEqual({ css: '@layer base{.example{c:d}}', removed: 1 });
    });
});
