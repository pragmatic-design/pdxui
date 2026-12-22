// Pure utility functions for flattening/unflattening nested objects to dotted-path keys.
// Used by createForm() to support nested DTOs (e.g., { customer: { name: 'Jane' } }
// → form['customer.name']).
//
// Design: arrays of objects are flattened per-item (items.0.product, items.1.qty).
// Arrays of primitives are NOT flattened — the value stays as the array itself.

// ─── flattenValues ─────────────────────────────────────────────────

function isPlainObject(val: unknown): val is Record<string, unknown> {
    return val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date);
}

// Prototype-pollution guard: dotted paths can come from server-driven form schemas
// or external values → never walk/write __proto__/constructor/prototype segments.
//
// Written out as comparisons at each key, where the key is read or written — not as a callback
// handed to `.some()`: the protection was the same, but CodeQL could not see it (#66), and a
// guard nobody can check reads exactly like a missing one.
const UNSAFE_KEY = (k: string): boolean => k === '__proto__' || k === 'constructor' || k === 'prototype';

/**
 * Flatten a nested object into dotted-path keys.
 * `{ customer: { name: 'Jane' } }` → `{ 'customer.name': 'Jane' }`.
 * Arrays of objects flatten per-item: `items: [{ qty: 2 }]` → `{ 'items.0.qty': 2 }`.
 * Arrays of primitives stay as-is: `tags: ['a','b']` → `{ 'tags': ['a','b'] }`.
 *
 * `isField` names the paths that are fields of their own (#1957): a plain object at such a path is
 * that field's value — a localized text `{ it, en }`, a range — and is kept whole, not walked into.
 */
export function flattenValues(
    obj: Record<string, unknown>,
    prefix = '',
    isField?: (path: string) => boolean,
): Record<string, unknown> {
    return flattenWithArrays(obj, prefix, isField);
}

/** Internal traversal shared with reset, which needs the arrays before flattening their rows. */
export function flattenWithArrays(
    obj: Record<string, unknown>,
    prefix: string,
    isField?: (path: string) => boolean,
    onArray?: (path: string, rows: unknown[]) => void,
): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
        // An own `__proto__` key — what JSON.parse makes — assigned below would re-point the
        // result's prototype.
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        const path = prefix ? `${prefix}.${key}` : key;
        if (onArray && Array.isArray(val)) onArray(path, val);
        if (isPlainObject(val) && !isField?.(path)) {
            Object.assign(result, flattenWithArrays(val, path, isField, onArray));
        } else if (Array.isArray(val) && val.length > 0 && isPlainObject(val[0])) {
            // Array of objects — flatten each item
            for (let i = 0; i < val.length; i++) {
                Object.assign(result, flattenWithArrays(val[i] as Record<string, unknown>, `${path}.${i}`, isField, onArray));
            }
        } else {
            result[path] = val;
        }
    }
    return result;
}

// ─── unflattenValues ───────────────────────────────────────────────

/**
 * Reconstruct a nested object from dotted-path keys.
 * `{ 'customer.name': 'Jane' }` → `{ customer: { name: 'Jane' } }`.
 * Numeric path segments create arrays: `{ 'items.0.qty': 2 }` → `{ items: [{ qty: 2 }] }`.
 */
export function unflattenValues(flat: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    // Sort keys so array indices are processed in order
    const keys = Object.keys(flat).sort();
    for (const path of keys) {
        setNestedValue(result, path, flat[path]);
    }
    return result;
}

// ─── Path helpers ──────────────────────────────────────────────────

/** Get a value from a nested object by dotted path. */
export function getNestedValue(obj: unknown, path: string): unknown {
    const parts = path.split('.');
    if (parts.some(UNSAFE_KEY)) return undefined; // don't read across prototype keys
    let current: unknown = obj;
    for (const part of parts) {
        if (current == null) return undefined;
        if (Array.isArray(current)) {
            const idx = Number(part);
            current = Number.isNaN(idx) ? undefined : current[idx];
        } else if (typeof current === 'object') {
            current = (current as Record<string, unknown>)[part];
        } else {
            return undefined;
        }
    }
    return current;
}

/** Set a value in a nested object by dotted path, creating intermediate objects/arrays as needed. */
export function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): void {
    const parts = path.split('.');
    // The whole path first, so a refused one writes nothing at all, not its first segments.
    if (parts.some(UNSAFE_KEY)) return;
    let current: Record<string, unknown> = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const key = parts[i];
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
        const nextKey = parts[i + 1];
        const isNextIndex = /^\d+$/.test(nextKey);
        if (current[key] === undefined || current[key] === null) {
            current[key] = isNextIndex ? [] : {};
        }
        current = current[key] as Record<string, unknown>;
    }
    const lastKey = parts[parts.length - 1];
    if (lastKey === '__proto__' || lastKey === 'constructor' || lastKey === 'prototype') return;
    current[lastKey] = value;
}

/**
 * Get all dotted-path keys that start with a given prefix.
 * Used by field-list to find all fields belonging to an array item.
 */
export function getFieldsByPrefix(fields: Record<string, unknown>, prefix: string): string[] {
    const prefixDot = prefix + '.';
    return Object.keys(fields).filter(k => k.startsWith(prefixDot));
}
