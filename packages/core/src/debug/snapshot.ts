// Devtools deal in data snapshots. Never ask an application object to
// convert itself, enumerate via an overridden iterator, or run its getters.
const MAX_DEPTH = 4;
const MAX_ITEMS = 50;
const ACCESSOR = '[Accessor]';

export function sensitive(name: string): boolean {
    const compact = name.replace(/[-_\s]/g, '');
    return /(?:password|passwd|passphrase|token|secret|authorization|cookie|apikey|privatekey|credential|sessionid)$/i.test(compact)
        || /(?:^|[:.])(?:pdx)?(?:passwordinput|otpinput)(?:[:.]|$)/i.test(compact)
        || /(?:^|[:.])(?:pin|otp|cvv)$/i.test(compact);
}

export function dataProperty(object: object, key: PropertyKey): unknown {
    const property = Object.getOwnPropertyDescriptor(object, key);
    if (!property) return undefined;
    return 'value' in property ? property.value : ACCESSOR;
}

function nodeLabel(node: Node): string {
    if (!(node instanceof Element)) return '<node>';
    const id = Element.prototype.getAttribute.call(node, 'id');
    const name = Object.getOwnPropertyDescriptor(Element.prototype, 'localName')?.get?.call(node);
    return `<${name ?? 'element'}${id ? '#' + id : ''}>`;
}

function keyName(key: unknown, i: number): string {
    return key !== null && (typeof key === 'object' || typeof key === 'function') ? '[key ' + i + ']' : String(key);
}

/** JSON data for the console, devtools and overlay. Truncate the walk as
 * well as the result, even for cyclic objects with many references. */
export function devSerialise(input: unknown): unknown {
    let remaining = 1000;
    function visit(value: unknown, depth: number): unknown {
        if (--remaining < 0) return '[Truncated]';
        if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
        if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
        if (value === undefined) return null;
        if (typeof value === 'bigint' || typeof value === 'symbol') return String(value);
        if (typeof value === 'function') {
            const name = dataProperty(value, 'name');
            return '[function ' + (typeof name === 'string' && name || 'anonymous') + ']';
        }
        if (typeof Node !== 'undefined' && value instanceof Node) return nodeLabel(value);
        if (value instanceof Date) {
            const time = Date.prototype.getTime.call(value);
            return Number.isFinite(time) ? new Date(time).toISOString() : 'Invalid Date';
        }
        if (value instanceof Error) {
            const name = dataProperty(value, 'name');
            const message = dataProperty(value, 'message');
            return { name: typeof name === 'string' ? name : 'Error', message: typeof message === 'string' ? message : '' };
        }
        if (depth >= MAX_DEPTH) return Array.isArray(value) ? '[Array]' : '[Object]';
        if (Array.isArray(value) || value instanceof Set) {
            const out: unknown[] = [];
            const set = value instanceof Set;
            const size = set ? Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!.call(value) : value.length;
            const iterator = set ? Set.prototype.values.call(value) : null;
            while (out.length < Math.min(size, MAX_ITEMS) && remaining > 0) {
                out.push(visit(iterator ? iterator.next().value : dataProperty(value, out.length), depth + 1));
            }
            if (out.length < size) out.push('…' + (size - out.length) + ' more');
            return out;
        }
        const out: Record<string, unknown> = Object.create(null);
        let count = 0;
        if (value instanceof Map) {
            const size = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!.call(value);
            for (const [k, item] of Map.prototype.entries.call(value)) {
                if (count >= MAX_ITEMS || remaining <= 0) break;
                const name = keyName(k, count++);
                out[name] = sensitive(name) ? '***' : visit(item, depth + 1);
            }
            if (size > count) out['…'] = (size - count) + ' more';
        } else {
            const keys = Object.keys(value);
            for (const key of keys) {
                if (count >= MAX_ITEMS || remaining <= 0) break;
                out[key] = sensitive(key) ? '***' : visit(dataProperty(value, key), depth + 1);
                count++;
            }
            if (keys.length > count) out['…'] = (keys.length - count) + ' more';
        }
        return out;
    }
    try {
        return visit(input, 0);
    } catch {
        // A revoked Proxy or exotic host object may reject reflection.
        return '[Unavailable]';
    }
}
