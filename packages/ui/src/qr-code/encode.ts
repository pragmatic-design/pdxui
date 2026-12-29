import { payload } from './payload';

interface Matrix {
    width: number;
    modules: Uint8Array;
    mask: number;
}

/** One horizontal stroke per run, in module coordinates. The SVG adds the quiet zone. */
export function qrPath({ width, modules }: Matrix): string {
    let path = '';
    for (let y = 0; y < width; y++) {
        const offset = y * width;
        for (let x = 0; x < width; x++) {
            if (!modules[offset + x]) continue;
            const start = x;
            while (x + 1 < width && modules[offset + x + 1]) x++;
            path += 'M' + start + ' ' + y + 'h' + (x - start + 1);
        }
    }
    return path;
}

/** The version and format fields carry their own check bits (ISO/IEC 18004). */
function field(value: number, bits: number, polynomial: number): number {
    let r = value << bits;
    for (let i = 5; i >= 0; i--) {
        if (r & (1 << (i + bits))) r ^= polynomial << i;
    }
    return value << bits | r;
}

export function encodeQr(input: unknown, correction: string): Matrix | null {
    if (typeof input !== 'string' || !input || input.length > 7089 || /[\ud800-\udfff]/u.test(input)) return null;
    const level = 'LMQH'.indexOf(correction);
    if (level < 0 || correction.length !== 1) return null;
    const data = payload(input, level);
    if (!data) return null;
    const { version, centers, words } = data;
    const width = version * 4 + 17;
    const base = new Uint8Array(width * width);
    // Bit 1 reserves a position for function patterns. Bit 0 holds its colour.
    function set(x: number, y: number, dark: boolean) {
        base[y * width + x] = dark ? 3 : 2;
    }
    function target(cx: number, cy: number, radius: number) {
        for (let y = Math.max(0, cy - radius); y <= Math.min(width - 1, cy + radius); y++) {
            for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x++) {
                const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
                set(x, y, radius === 2 ? d !== 1 : d !== 2 && d !== 4);
            }
        }
    }
    for (let i = 0; i < width; i++) {
        set(6, i, i % 2 === 0);
        set(i, 6, i % 2 === 0);
    }
    target(3, 3, 4);
    target(width - 4, 3, 4);
    target(3, width - 4, 4);
    if (version > 1) {
        const step = version === 32 ? 26 : 2 * Math.ceil((width - 13) / (2 * (centers - 1)));
        const positions = [6];
        for (let n = 0; n < centers - 1; n++) positions.push(width - 7 - n * step);
        for (const x of positions) for (const y of positions) {
            if (x + y === 12 || (x === 6 && y === width - 7) || (y === 6 && x === width - 7)) continue;
            target(x, y, 2);
        }
    }
    if (version >= 7) {
        const encoded = field(version, 12, 0x1f25);
        for (let k = 0; k < 18; k++) {
            const x = width - 11 + k % 3;
            const y = Math.floor(k / 3);
            const dark = !!(encoded & (1 << k));
            set(x, y, dark);
            set(y, x, dark);
        }
    }

    function format(mask: number) {
        const bits = field(([1, 0, 3, 2][level] << 3) | mask, 10, 0x537) ^ 0x5412;
        for (let k = 0; k < 15; k++) {
            const dark = !!(bits & (1 << k));
            if (k < 8) {
                set(8, k < 6 ? k : k + 1, dark);
                set(width - 1 - k, 8, dark);
            } else {
                set(k === 8 ? 7 : 14 - k, 8, dark);
                set(8, width - 15 + k, dark);
            }
        }
        set(8, width - 8, true);
    }
    format(0);

    // Data runs in alternating vertical pairs, skipping the timing column.
    let cursor = 0;
    let up = true;
    for (let right = width - 1; right > 0; right -= 2) {
        if (right === 6) right--;
        for (let row = 0; row < width; row++) {
            const y = up ? width - 1 - row : row;
            for (let x = right; x >= right - 1; x--) {
                const at = y * width + x;
                if (base[at] & 2) continue;
                if (cursor < words.length * 8) base[at] = (words[cursor >> 3] >> (7 - cursor % 8)) & 1;
                cursor++;
            }
        }
        up = !up;
    }

    // Only the best and current bitmap are live, even at version 40.
    let modules = new Uint8Array(base.length);
    let work = new Uint8Array(base.length);
    let score = Infinity;
    let mask = 0;
    for (let i = 0; i < 8; i++) {
        if (i) format(i);
        for (let y = 0, n = 0; y < width; y++) {
            for (let x = 0; x < width; x++, n++) {
                const bit = base[n];
                work[n] = bit & 2 ? bit & 1 : bit ^ Number(invert(i, x, y));
            }
        }
        const cost = penalty(work, width, score);
        if (cost < score) {
            score = cost;
            mask = i;
            const previous = modules;
            modules = work;
            work = previous;
        }
    }
    return { width, modules, mask };
}

function invert(mask: number, x: number, y: number): boolean {
    switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
        case 5: return x * y % 6 === 0;
        case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
        default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
}

// Count flat runs and finder-like stripes on both axes, then flat squares
// and imbalance. A mask already over the best score cannot win.
function penalty(bits: Uint8Array, width: number, limit: number): number {
    let cost = 0;
    let dark = 0;
    for (let line = 0; line < width * 2; line++) {
        const row = line < width;
        const step = row ? 1 : width;
        let at = row ? line * width : line - width;
        let run = 0;
        let history = 0;
        for (let i = 0; i < width + 4; i++, at += step) {
            const bit = i < width ? bits[at] : 0;
            if (i < width) {
                run = bit === (history & 1) ? run + 1 : 1;
                cost += run === 5 ? 3 : run > 5 ? 1 : 0;
                if (row) {
                    dark += bit;
                    if (line && i && run > 1 && bits[at - width] === bit && bits[at - width - 1] === bit) cost += 3;
                }
            }
            history = ((history << 1) | bit) & 2047;
            if (history === 0x05d || history === 0x5d0) cost += 40;
        }
        if (cost >= limit) return cost;
    }
    return cost + Math.floor(Math.abs(20 * dark / bits.length - 10)) * 10;
}
