// A browser files each rule under the id, class or tag of its rightmost compound, and tries it only
// on the elements that have that key. `:is(a, b)` in the rightmost compound, and a nested `&` under a
// selector list, have no single key: the rule is tried on every element of the page. `keySelectors`
// writes them as selector lists, each selector with a key, and only where the cascade cannot tell
// the difference. What it leaves alone is as much the contract as what it rewrites.

import { describe, it, expect } from 'vitest';
import { keySelectors, keySelectorList, specificity } from '../src/compiler/keyed-selectors';

describe('specificity', () => {
    it.each([
        ['.a', [0, 1, 0]],
        ['pdx-card', [0, 0, 1]],
        ['#x.a[b]:hover', [1, 3, 0]],
        ['a > b ~ c', [0, 0, 3]],
        ['.a::before', [0, 1, 1]],
        ['.a:before', [0, 1, 1]],
        [':where(pdx-card:state(open)) > [data-part="root"]', [0, 1, 0]],
        [':is(.a, #b) c', [1, 0, 1]],
        [':not(.a, b)', [0, 1, 0]],
        ['li:nth-child(2n + 1)', [0, 1, 1]],
        ['*', [0, 0, 0]],
    ])('%s', (selector, expected) => {
        expect(specificity(selector)).toEqual(expected);
    });

    it.each(['&:hover', ':host(.a)', 'li:nth-child(2n of .a)', '::slotted(.a)', 'svg|a', '.a\\:b'])('%s cannot be told', (selector) => {
        expect(specificity(selector)).toBeNull();
    });
});

describe(':is() in the rightmost compound', () => {
    it('alternatives of the same weight become selectors of their own, a tag first in its compound', () => {
        expect(keySelectorList('.x :is(.a, .b)')).toBe('.x .a,.x .b');
        expect(keySelectorList(':is(.a, [data-b]):hover')).toBe('.a:hover,[data-b]:hover');
        expect(keySelectorList('.x:is(a, b):hover')).toBe('a.x:hover,b.x:hover');
    });

    it('alternatives of different weight are left: :is() weighs what its heaviest does', () => {
        expect(keySelectorList('.x :is(.pdx-group, pdx-group):hover')).toBe('.x :is(.pdx-group, pdx-group):hover');
        expect(keySelectorList(':is(.a, #b)')).toBe(':is(.a, #b)');
    });

    it('a pseudo-element after it stays after each', () => {
        expect(keySelectorList(':is(.a, .b)::before')).toBe('.a::before,.b::before');
    });

    it('an alternative with an ancestor is written out only when nothing stands before it', () => {
        const card = ':is(.pdx-card-clickable, :where(pdx-card:state(clickable)) > [data-part="root"])';
        expect(keySelectorList(`${card}:focus-visible`)).toBe('.pdx-card-clickable:focus-visible,:where(pdx-card:state(clickable)) > [data-part="root"]:focus-visible');
        // `.x :is(a > b)` is an element b under a, somewhere under .x; `.x a > b` puts .x above a.
        expect(keySelectorList(`.x ${card}`)).toBe(`.x ${card}`);
    });

    it('a second type in the compound is left: a compound holds one', () => {
        expect(keySelectorList('a:is(b, i)')).toBe('a:is(b, i)');
    });

    it('one that is not in the rightmost compound is left: the rule already has a key', () => {
        expect(keySelectorList(':is(.a, .b) button')).toBe(':is(.a, .b) button');
    });

    it('two in one compound are both written out, and a product past the limit is left', () => {
        expect(keySelectorList(':is(.a, .b):is(.c, .d)')).toBe('.a.c,.a.d,.b.c,.b.d');
        const many = (letter: string) => `:is(${Array.from({ length: 6 }, (_, i) => `.${letter}${i}`).join(', ')})`;
        // Six by six is thirty-six selectors: the first is written out, the second stays as written.
        const product = keySelectorList(`${many('a')}${many('b')}`);
        expect(product.startsWith(`.a0${many('b')},.a1${many('b')}`)).toBe(true);
        expect(product.match(/:is\(/g)).toHaveLength(6);
    });

    it('one inside :not() is another selector, and is left', () => {
        expect(keySelectorList('.x:not(:is(.a, .b))')).toBe('.x:not(:is(.a, .b))');
    });
});

describe(':where() in the rightmost compound', () => {
    it('keeps its zero: each alternative stays inside a :where() of its own', () => {
        expect(keySelectorList(':where(.a, b) > i')).toBe(':where(.a, b) > i');
        expect(keySelectorList('.x :where(.a, b)')).toBe('.x :where(.a),.x :where(b)');
        expect(keySelectorList('.x :where(.a > i, #b)')).toBe('.x :where(.a > i),.x :where(#b)');
        expect(specificity('.x :where(.a)')).toEqual(specificity('.x :where(.a, b)'));
    });
});

describe('nested rules', () => {
    it('are lifted out under each parent when the parents weigh the same', () => {
        expect(keySelectors('.a, .b { color: red; &:hover { color: blue; } }')).toBe('.a,.b{color: red;}.a:hover,.b:hover{color: blue;}');
    });

    it('a declaration written after a nested rule stays after it', () => {
        expect(keySelectors('.a{color:red;&:hover{color:blue}margin:0}')).toBe('.a{color:red;}.a:hover{color:blue}.a{margin:0}');
    });

    it('a nested rule without & stands under its parent, and one that starts with a combinator after it', () => {
        expect(keySelectors('.a{.b{c:d}}')).toBe('.a .b{c:d}');
        expect(keySelectors('.a{> .b{c:d}}')).toBe('.a > .b{c:d}');
    });

    it('a selector written with an escape or a namespace is left: its weight is not read', () => {
        expect(keySelectorList(':is(.a\\:b, i)')).toBe(':is(.a\\:b, i)');
    });

    it('parents of different weight keep their nesting: & weighs what the heaviest does', () => {
        const css = '.a, #b { &:hover { color: blue; } }';
        expect(keySelectors(css)).toBe(css);
    });

    it('& anywhere but at the start keeps its nesting: it reads the parent\'s ancestors from the element', () => {
        for (const css of ['.a .b{.x &{c:d}}', '.a{&:not(&.x){c:d}}', '.a{& + &{c:d}}']) expect(keySelectors(css)).toBe(css);
    });

    it('a media query inside a rule goes around what it held', () => {
        expect(keySelectors('.a{color:red;@media (width > 1px){color:blue;&:hover{c:d}}}')).toBe('.a{color:red;}@media (width > 1px){.a{color:blue;}.a:hover{c:d}}');
    });

    it('two levels are lifted, the inner under what the outer became', () => {
        expect(keySelectors('.a,.b{&:hover{& > i{c:d}}}')).toBe('.a:hover > i,.b:hover > i{c:d}');
    });

    it('a lifted selector is keyed too', () => {
        expect(keySelectors('.x{&:is(.a,.b){c:d}}')).toBe('.x.a,.x.b{c:d}');
    });
});

describe('what it does not read', () => {
    it.each([
        '@keyframes spin { from { rotate: 0deg } to { rotate: 1turn } }',
        '@font-face { font-family: X; src: url("a{b}.woff2") }',
        '@scope (.a) to (.b) { :is(.c, .d) { e: f } }',
        '.a { --block: { color: red }; color: blue }',
        '.a { content: "}{:is(.x, .y)"; }',
        '/* :is(.a, .b) { } */ .c { d: e }',
        '@import url("x.css") layer(base);',
    ])('%s', (css) => {
        expect(keySelectors(css)).toBe(css);
    });

    it('a stylesheet with a stray brace is returned as it is', () => {
        const css = '.a { color: red } } :is(.b, .c) { d: e }';
        expect(keySelectors(css)).toBe(css);
    });
});

// Found by an independent review of the first version, each with the page it would have changed.
describe('what a rewrite would change, and so is left as written', () => {
    it.each([
        // A list is not forgiving: one unknown selector drops the rule, where :is() drops the alternative.
        [':is(.ok,:future-pseudo){color:red}', 'an alternative this module does not know'],
        [':is(> .x,.ok){color:red}', 'an alternative that starts with a combinator'],
        ['.p:is(:global(#x),.ok){color:red}', 'a CSS Modules marker'],
        // `of #p` weighs an id: an element .x that is not that child would lose the rule to a class.
        [':is(.x,:nth-child(1 OF #p)){color:red}', ':nth-child() with a selector, in any case'],
        // :is() never matches a pseudo-element; a list would style it.
        [':is(i,:before){color:red}', 'a pseudo-element with one colon'],
        [':is(i,::before){color:red}', 'a pseudo-element with two'],
        // & never stands for the parent's pseudo-element.
        ['.a:before{&{content:"x"}}', 'a parent that names a pseudo-element'],
        ['.a::after{&:hover{content:"x"}}', 'the same with two colons'],
        // A comment inside a selector is not the end of it.
        ['.a{.b/*x*/.c{color:red}}', 'a comment inside a nested selector'],
        ['.a/*x*/:is(.b,.c){color:red}', 'a comment inside a selector'],
        // Native nesting does not join names: `&-active` is not `.a-active`.
        ['.a{&-active{color:red}}', 'a suffix after &'],
        ['.a{&div{color:red}}', 'a type after &'],
    ])('%s — %s', (css) => {
        expect(keySelectors(css)).toBe(css);
    });

    it('a type written with an underscore is a type, and goes first in its compound', () => {
        expect(keySelectorList('.x:is(_a,_b)')).toBe('_a.x,_b.x');
    });

    it('a comment before a rule stays before it, and before what a nested rule becomes', () => {
        expect(keySelectors('/* one */ .x :is(.a,.b){c:d}')).toBe('/* one */ .x .a,.x .b{c:d}');
        expect(keySelectors('.a,.b{/* two */&:hover{c:d}}')).toBe('/* two */.a:hover,.b:hover{c:d}');
    });

    it.each(['.a:unknown-thing', '.a:nth-child(2n of .b)', '.a:host(.b)', '.a::part(x)', '.a::highlight(x)', 'a|b', '.a\\.b', '.a:hover(x)'])('%s is not weighed', (selector) => {
        expect(specificity(selector)).toBeNull();
    });

    it.each([
        ['.a:nth-child(2n+1)', [0, 2, 0]], ['.a:nth-child(odd)', [0, 2, 0]], ['.a:nth-last-of-type(-n + 3)', [0, 2, 0]],
        ['pdx-x:state(open)', [0, 1, 1]], [':dir(rtl)', [0, 1, 0]], ['a:has(> img)', [0, 0, 2]], ['-x-y', [0, 0, 1]],
    ])('%s is', (selector, expected) => {
        expect(specificity(selector)).toEqual(expected);
    });
});

describe('inside group rules', () => {
    it('rules in @layer, @media, @supports and @container are keyed', () => {
        expect(keySelectors('@layer pdx.components{@media (width > 1px){.x :is(.a,.b){c:d}}}')).toBe('@layer pdx.components{@media (width > 1px){.x .a,.x .b{c:d}}}');
    });

    it('is its own fixed point', () => {
        const once = keySelectors('.a,.b{&:hover{c:d}} .x :is(.a,.b)::after{e:f}');
        expect(keySelectors(once)).toBe(once);
    });
});
