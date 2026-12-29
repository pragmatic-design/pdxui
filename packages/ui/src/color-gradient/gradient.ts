/** The editor accepts a finite CSS subset. Only serialized, validated parts reach the preview. */
export type ColorStop = { at: number; color: string; alpha: number };
export type Gradient = { angle: number; stops: ColorStop[] };
export const maxStops = 16;
export const decimals = (n: number) => Math.round(n * 100) / 100;
const byte = (n: number) => Math.round(n).toString(16).padStart(2, '0');

export function parseGradient(value: string): Gradient | null {
    if (typeof value !== 'string' || value.length > 1024) return null;
    const css = value.trim().toLowerCase();
    if (!css.startsWith('linear-gradient(') || !css.endsWith(')')) return null;
    const args = css.slice(16, -1).split(',');
    if (args.length < 3 || args.length > maxStops + 1) return null;
    const degrees = /^(-?\d{1,6}(?:\.\d{1,2})?)deg$/.exec(args[0].trim());
    if (!degrees) return null;
    const angle = decimals((Number(degrees[1]) % 360 + 360) % 360);
    const stops: ColorStop[] = [];
    let last = 0;
    for (let i = 1; i < args.length; i++) {
        const match = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\s+(\d{1,3}(?:\.\d{1,2})?)%$/.exec(args[i].trim());
        if (!match) return null;
        const at = Number(match[2]);
        if (at < last || at > 100) return null;
        last = at;
        let hex = match[1];
        if (hex.length <= 4) hex = hex.replace(/./g, c => c + c);
        stops.push({ at, color: '#' + hex.slice(0, 6), alpha: hex.length === 8 ? parseInt(hex.slice(6), 16) : 255 });
    }
    return { angle, stops };
}

export function serializeGradient({ angle, stops }: Gradient) {
    const colors = stops.map(s => s.color + (s.alpha === 255 ? '' : byte(s.alpha)) + ' ' + s.at + '%');
    return 'linear-gradient(' + angle + 'deg, ' + colors.join(', ') + ')';
}

export function reverseStops(stops: ColorStop[]) {
    return stops.map(stop => ({ ...stop, at: decimals(100 - stop.at) })).reverse();
}

function largestGap(stops: ColorStop[]) {
    let start = 0, gap = 0, middle = 0;
    for (let i = 0; i <= stops.length; i++) {
        const end = stops[i]?.at ?? 100;
        if (end - start > gap) {
            gap = end - start;
            middle = start + gap / 2;
        }
        start = end;
    }
    return middle;
}

/** Interpolate premultiplied sRGB so a transparent black endpoint does not darken the new stop. */
export function insertStop({ stops }: Pick<Gradient, 'stops'>, position = largestGap(stops)) {
    if (stops.length >= maxStops || !Number.isFinite(position) || position < 0 || position > 100) return null;
    const at = decimals(position);
    let index = 0;
    while (index < stops.length && stops[index].at <= at) index++;
    const a = stops[index - 1] ?? stops[0], b = stops[index] ?? a;
    const ratio = a === b ? 0 : (at - a.at) / (b.at - a.at);
    const left = (1 - ratio) * a.alpha, right = ratio * b.alpha;
    const alpha = left + right;
    const color = alpha === 0 ? a.color : '#' + [1, 3, 5].map(i => {
        const x = parseInt(a.color.slice(i, i + 2), 16);
        const y = parseInt(b.color.slice(i, i + 2), 16);
        return byte((x * left + y * right) / alpha);
    }).join('');
    const next = stops.slice();
    next.splice(index, 0, { at, color, alpha: Math.round(alpha) });
    return { index, stops: next };
}
