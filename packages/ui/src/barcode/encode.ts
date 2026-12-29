// ISO/IEC 15417, values 0..106 in order. Alternate bar/space widths in modules.
// Start A is unused. Printable ASCII uses B, digit pairs can switch to C.
const runs = (
    '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
    '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
    '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
    '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
    '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
    '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
    '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
    '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
    '114131 311141 411131 211412 211214 211232 2331112'
).split(' ');

// ISO/IEC 15420. Left odd and right digits share widths, left even digits reverse them.
const digits = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'];
const parity = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];

interface Label {
    value: string;
    width: number;
    height: number;
    path: string;
    captions: { x: number; text: string }[];
}

/** One path for all bars. Positions and quiet zones are integer multiples of one module. */
export function barcode(input: unknown, format: string): Label | null {
    if (typeof input !== 'string' || !input || input.length > 128) return null;
    let x = 0;
    let path = '';
    function mark(width: number, height: number) {
        path += `M${x} 2h${width}v${height}h-${width}Z`;
        x += width;
    }

    if (format === 'code128') {
        if (/[^ -~]/.test(input)) return null;
        const words = code128(input);
        let sum = words[0];
        for (let i = 1; i < words.length; i++) sum += i * words[i];
        words.push(sum % 103, 106);
        x = 10;
        const height = Math.max(40, Math.ceil((words.length * 11 + 2) * 0.15));
        for (const word of words) {
            const widths = runs[word];
            for (let j = 0; j < widths.length; j++) {
                if (j % 2) x += +widths[j];
                else mark(+widths[j], height);
            }
        }
        const width = x + 10;
        return { value: input, width, height, path, captions: [{ x: width / 2, text: input }] };
    }

    const short = format === 'ean8';
    const upc = format === 'upca';
    const length = short ? 8 : upc ? 12 : format === 'ean13' ? 13 : 0;
    if ((input.length !== length && input.length !== length - 1) || /\D/.test(input)) return null;
    let sum = 0;
    for (let i = length - 2; i >= 0; i--) sum += +input[i] * ((length - i) % 2 ? 1 : 3);
    const check = (10 - sum % 10) % 10;
    if (input.length === length && +input[length - 1] !== check) return null;
    const value = input.length === length ? input : input + check;
    const data = short || upc ? value : value.slice(1);
    const half = data.length / 2;
    const pattern = parity[format === 'ean13' ? +value[0] : 0];
    const height = short ? 56 : 70;
    const left = short ? 7 : upc ? 9 : 11;
    x = left;
    function guard() {
        mark(1, height + 5);
        x++;
        mark(1, height + 5);
    }
    guard();
    for (let i = 0; i < data.length; i++) {
        if (i === half) {
            x++;
            guard();
            x++;
        }
        const widths = digits[+data[i]];
        const tall = upc && (i === 0 || i === data.length - 1);
        for (let j = 0; j < 4; j++) {
            const n = +widths[i < half && pattern[i] === '1' ? 3 - j : j];
            if (j % 2 === (i < half ? 1 : 0)) mark(n, tall ? height + 5 : height);
            else x += n;
        }
    }
    guard();
    const captions = [
        { x: left + 3 + half * 3.5 + (upc ? 3.5 : 0), text: data.slice(upc ? 1 : 0, half) },
        { x: x - 3 - half * 3.5 - (upc ? 3.5 : 0), text: data.slice(half, upc ? -1 : undefined) },
    ];
    if (!short) captions.unshift({ x: left / 2, text: value[0] });
    if (upc) captions.push({ x: x + 4.5, text: value[11] });
    return { value, path, width: x + (upc ? 9 : 7), height, captions };
}

// An interior run must save both switches. At the ends only one is needed.
// For an odd final run entered from B, write the first digit before switching.
function code128(text: string): number[] {
    const words: number[] = [];
    let i = 0;
    function literal() {
        if (!words.length) words.push(104);
        words.push(text.charCodeAt(i++) - 32);
    }
    while (i < text.length) {
        let end = i;
        while (end < text.length && text[end] >= '0' && text[end] <= '9') end++;
        const count = end - i;
        const last = end === text.length;
        if (count < (i === 0 && last ? 2 : i === 0 || last ? 4 : 6)) {
            do literal(); while (i < end);
            continue;
        }
        if (last && count % 2 && i > 0) literal();
        words.push(i === 0 ? 105 : 99);
        for (; i + 1 < end; i += 2) words.push(+text.slice(i, i + 2));
        if (i < text.length) words.push(100);
        if (i < end) literal();
    }
    return words;
}
