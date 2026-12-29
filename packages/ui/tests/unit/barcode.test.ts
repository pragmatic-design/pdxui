import { afterEach, expect, it } from 'vitest';
import { tick, cleanup } from './helpers';
import '../../src/barcode/pdx-barcode.pdx';

afterEach(cleanup);

async function mount(value: string, format = 'code128') {
    const host = Object.assign(document.createElement('pdx-barcode'), { value, format, showText: true, label: '', moduleWidth: 0 });
    document.body.append(host);
    await tick(8);
    return host;
}

it('keeps captions inert, left to right and present in the accessible name when hidden', async () => {
    const host = await mount('<x-tag a="&">  1');
    const svg = host.querySelector('svg')!;
    expect(svg.querySelector('text')?.textContent).toBe(host.value);
    expect(svg.querySelector('x-tag')).toBeNull();
    expect(svg.getAttribute('direction')).toBe('ltr');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe(host.value);
    host.showText = false;
    host.label = 'Shelf B';
    await tick(4);
    expect(host.querySelector('text')).toBeNull();
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toBe('Shelf B');
});

it('replaces stale bars on failure, then renders the new checksum when corrected', async () => {
    const host = await mount('400638133393', 'ean13');
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toBe('4006381333931');
    const path = host.querySelector('path')?.getAttribute('d');
    expect(path).toBeTruthy();
    host.value += '2';
    await tick(4);
    expect(host.querySelector('svg')).toBeNull();
    expect(host.querySelector('[data-part=error]')?.textContent).toContain('Invalid barcode');
    host.format = 'upca';
    host.value = '036000291452';
    await tick(4);
    expect(host.querySelector('path')?.getAttribute('d')).not.toBe(path);
    expect(Array.from(host.querySelectorAll('text'), t => t.textContent).join('')).toBe(host.value);
    host.value = '';
    await tick(4);
    expect(host.querySelector('svg, [data-part=error]')).toBeNull();
});

it('reacts to physical module width changes and rejects nonfinite values', async () => {
    const host = await mount('96385074', 'ean8');
    host.moduleWidth = 0.4;
    await tick(4);
    expect(host.querySelector('svg')?.getAttribute('style')).toContain('32.4mm');
    host.moduleWidth = Infinity;
    await tick(4);
    expect(host.querySelector('svg')?.getAttribute('style')).toContain('26.73mm');
});
