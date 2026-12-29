// QR Model 2 (ISO/IEC 18004). For each of L, M, Q, H: check words per
// block and number of blocks, indexed by version minus one.
const layout = [
    [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Smallest version that fits one lossless segment, including the UTF-8 declaration. */
export function payload(text: string, level: number) {
    const numeric = /^\d+$/.test(text);
    const alpha = !numeric && [...text].every(c => alphabet.includes(c));
    const mode = numeric ? 1 : alpha ? 2 : 4;
    const bytes = mode === 4 ? new TextEncoder().encode(text) : null;
    const count = bytes ? bytes.length : text.length;
    const eci = count !== text.length;
    const bits = (eci ? 12 : 0) + 4 + Math.ceil(count * (numeric ? 10 / 3 : alpha ? 11 / 2 : 8));
    for (let v = 1; v <= 40; v++) {
        const check = layout[level * 2][v - 1];
        const blocks = layout[level * 2 + 1][v - 1];
        const centers = 2 + Math.floor(v / 7);
        // Subtract alignment and version patterns. Remainder bits hold no codewords.
        const cells = 16 * v * v + 128 * v + 64 - (v < 2 ? 0 : (25 * centers - 10) * centers - 55) - (v < 7 ? 0 : 36);
        const capacity = (cells >> 3) - check * blocks;
        const range = v < 10 ? 0 : v < 27 ? 1 : 2;
        const lengthBits = bytes ? (range ? 16 : 8) : (numeric ? 10 : 9) + 2 * range;
        if (bits + lengthBits > capacity * 8) continue;

        const data = new Uint8Array(capacity);
        let cursor = 0;
        function put(value: number, length: number) {
            for (let bit = length - 1; bit >= 0; bit--, cursor++) {
                data[cursor >> 3] |= ((value >> bit) & 1) << (7 - cursor % 8);
            }
        }
        if (eci) put(0x71a, 12); // ECI mode 7, UTF-8 assignment 26
        put(mode, 4);
        put(count, lengthBits);
        if (bytes) {
            for (const byte of bytes) put(byte, 8);
        } else if (numeric) {
            for (let i = 0; i < count; i += 3) {
                const group = text.slice(i, i + 3);
                put(Number(group), group.length * 3 + 1);
            }
        } else {
            for (let i = 0; i < count; i += 2) {
                const a = alphabet.indexOf(text[i]);
                if (i + 1 < count) put(a * 45 + alphabet.indexOf(text[i + 1]), 11);
                else put(a, 6);
            }
        }
        // Up to four zero terminator bits, byte alignment, then alternating pad words.
        for (let i = Math.ceil((cursor + 4) / 8), pad = 236; i < capacity; i++, pad ^= 253) data[i] = pad;
        return { version: v, centers, words: interleave(data, blocks, check) };
    }
    return null;
}

// Products of bytes in the QR Reed-Solomon field. Share the small lookup
// tables across symbols and create them only on the first encoding.
let powers: Uint8Array;
let logs: Uint8Array;
function interleave(data: Uint8Array, blocks: number, check: number): Uint8Array {
    if (!powers) {
        powers = new Uint8Array(510);
        logs = new Uint8Array(256);
        for (let n = 0, x = 1; n < 255; n++) {
            logs[x] = n;
            powers[n] = powers[n + 255] = x;
            x = x << 1 ^ (x & 128 ? 0x11d : 0);
        }
    }
    const generator = new Uint8Array(check + 1);
    generator[0] = 1;
    for (let i = 0; i < check; i++) {
        for (let j = i + 1; j > 0; j--) {
            const c = generator[j - 1];
            if (c) generator[j] ^= powers[logs[c] + i];
        }
    }
    const result = new Uint8Array(data.length + blocks * check);
    const common = Math.floor(data.length / blocks);
    const short = blocks - data.length % blocks;
    const remainder = new Uint8Array(check);
    let at = 0;
    for (let b = 0; b < blocks; b++) {
        remainder.fill(0);
        for (let k = 0; k < common + Number(b >= short); k++) {
            const value = data[at++];
            result[k * blocks + b - (k === common ? short : 0)] = value;
            const lead = value ^ remainder[0];
            for (let j = 0; j < check; j++) {
                const c = generator[j + 1];
                remainder[j] = (j + 1 < check ? remainder[j + 1] : 0) ^ (lead && c ? powers[logs[lead] + logs[c]] : 0);
            }
        }
        for (let j = 0; j < check; j++) result[data.length + j * blocks + b] = remainder[j];
    }
    return result;
}
