// A block among a component's children is handed to core's `slotted` (#1957), which projects it as one
// unit into the slot its elements name: its markers alone had no `slot=`, and a branch drawn after the
// mount went to the default slot, or nowhere, and stayed. Only there: a block anywhere else, a
// snippet's body and a portal's are not a component's children, and an app with none carries none of it.

import { describe, it, expect } from 'vitest';
import { compile } from '../src/plugin';

const out = (template: string) => compile(`<template>${template}</template>\n<script>\nlet on = $signal(false);\nlet rows = $signal([]);\n</script>`, 'x.pdx').code;

describe('slotted blocks (#1957)', () => {
    it('an @if, an @for and a nested @if among a component\'s children are handed to slotted', () => {
        expect(out('<pdx-page-header>@if (on) { <button slot="actions">Save</button> }</pdx-page-header>')).toMatch(/replaceWith\(slotted\(__cf\d+\)\)/);
        expect(out('<pdx-page-header>@for (rows as r; track r) { <button slot="actions">{{ r }}</button> }</pdx-page-header>')).toMatch(/replaceWith\(slotted\(__cf\d+\)\)/);
        const nested = out('<pdx-page-header>@if (on) { @if (on) { <button slot="actions">Save</button> } }</pdx-page-header>');
        expect(nested.match(/slotted\(/g)).toHaveLength(2);
    });

    it('a block elsewhere, inside an element in the component, in a snippet or a portal is not', () => {
        for (const template of [
            '<div>@if (on) { <p>x</p> }</div>',
            '<pdx-page-header><div>@if (on) { <p>x</p> }</div></pdx-page-header>',
            '<pdx-data-grid>@snippet cell(row) { @if (on) { <b>x</b> } }</pdx-data-grid>',
            '<pdx-page-header>@portal(body) { @if (on) { <p>x</p> } }</pdx-page-header>',
        ]) {
            const code = out(template);
            expect(code, template).not.toContain('slotted');
        }
    });
});
