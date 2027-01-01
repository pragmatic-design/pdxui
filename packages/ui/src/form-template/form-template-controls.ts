// pdx-form-template's controls: the component each field type is drawn with (#1210).

// ─── Field Type → Component Tag ──────────────────────────────

export const TYPE_TAG: Record<string, string> = {
    text: 'pdx-input', email: 'pdx-input', password: 'pdx-password-input',
    url: 'pdx-input', tel: 'pdx-input',
    number: 'pdx-number-input', textarea: 'pdx-textarea',
    // A date is a pdx-date-picker, not the browser's own input through the pdx-input fallback.
    date: 'pdx-date-picker',
    select: 'pdx-select', checkbox: 'pdx-checkbox', switch: 'pdx-switch',
    radio: 'pdx-radio-group', slider: 'pdx-slider', rating: 'pdx-rating',
    color: 'pdx-color-picker', file: 'pdx-file-upload',
    tags: 'pdx-tag-input', segmented: 'pdx-segmented',
    lookup: 'pdx-autocomplete',
};

/**
 * The components a type needs beside the one it is drawn with: a radio field writes its options as
 * `<pdx-radio>` elements in its group. Read, with TYPE_TAG, by scripts/gen-parts.mjs: it is how the
 * compiler knows what to import for a form whose schema it can read.
 */
export const TYPE_ALSO: Record<string, string[]> = {
    radio: ['pdx-radio'],
};

// Controls that bind to `checked` instead of `value`
export const CHECKED_TYPES = new Set(['checkbox', 'switch']);
