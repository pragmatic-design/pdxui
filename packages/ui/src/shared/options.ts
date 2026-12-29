export interface NormalisedOption { label: string; value: unknown; _raw: unknown }

/** Select reads the configured fields strictly. Autocomplete also accepts
 * suggestions with the conventional label/value alongside custom fields. */
export function normaliseOptions(
    items: unknown,
    labelField: string,
    valueField: string,
    fallback = false,
): NormalisedOption[] {
    if (!Array.isArray(items)) return [];
    return items.map((item: unknown) => {
        if (typeof item === 'string' || typeof item === 'number') {
            return { label: String(item), value: item, _raw: item };
        }
        const obj = item as Record<string, unknown> | null;
        return {
            label: String(obj?.[labelField] ?? (fallback ? obj?.label : null) ?? ''),
            value: obj?.[valueField] ?? (fallback ? obj?.value : null) ?? item,
            _raw: item,
        };
    });
}
