// The reference's `@form` example holds its submit button on an empty form (#1513).
//
// docs/language/data.md shows `<button type="submit" :disabled="!signup.valid()">` on a form whose
// `name` and `email` are required. `valid()` was read off the messages the fields had shown, so on an
// untouched form it was true and the button was enabled: the pattern the example teaches did not work.
// This compiles the example as the page prints it and mounts it.

import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as core from '../src/index';
import { tick } from '../src/testing/index';
import { compile } from '../../compiler/src/plugin';

const DATA_MD = resolve(__dirname, '../../../docs/language/data.md');

const mounted: HTMLElement[] = [];
afterEach(() => { for (const el of mounted.splice(0)) el.remove(); });

/** The first pdx example of data.md whose button reads `!signup.valid()`. */
function signupExample(): string {
    const fences = [...readFileSync(DATA_MD, 'utf8').matchAll(/^```pdx\n([\s\S]*?)^```/gm)].map(m => m[1]);
    const example = fences.find(f => f.includes(':disabled="!signup.valid()"'));
    if (!example) throw new Error('data.md no longer has the signup example');
    return example;
}

function load(source: string, file: string): void {
    const { code, warnings } = compile(source, file, [], undefined, {});
    expect(warnings.filter((w) => w.severity === 'error'), 'the example did not compile clean').toEqual([]);
    const body = code.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*'@pdxui\/core';?\s*$/gm, 'const {$1} = __core;');
    new Function('__core', body)(core);
}

describe("data.md's @form example", () => {
    it('keeps its submit button disabled on the empty form, and while a required field is still empty', async () => {
        load(signupExample(), 'signupdoc.pdx');
        const el = document.createElement('app-signupdoc');
        document.body.appendChild(el);
        mounted.push(el);
        await tick();
        const button = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
        expect(button, 'the example renders its button').not.toBeNull();
        expect(button.disabled, 'an empty form with required fields is not valid').toBe(true);

        // The name filled in, the email still empty: still not valid.
        const input = el.querySelector<HTMLInputElement>('input')!;
        input.value = 'Ada Lovelace';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await tick();
        expect(button.disabled).toBe(true);
    });
});
