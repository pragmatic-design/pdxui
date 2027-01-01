// pdx-form-template's field builder: the control each schema field gets, and a group's fields; a list
// field is form-template-list.ts's. Module-level, beside the component (#1210): its .pdx renders the
// form and calls createFieldElement once per field.

import { effect, onDispose, getFieldTypeTag, formField } from '@pdxui/core';
import type { Form, FormFieldSchema } from '@pdxui/core';
import { onControlValue } from '../shared/model-event';
import { TYPE_TAG, CHECKED_TYPES } from './form-template-controls';
import { createListElement } from './form-template-list';
// The DOM it builds draws with the CSS-only tier's forms sheet, which base.css does not carry (#1564).
import '@pdxui/design/surfaces/fields.css';

// ─── DOM Field Builder ────────────────────────────────────────

// Types that should default to full-width in grid layout
const FULL_WIDTH_TYPES = new Set(['textarea', 'switch', 'checkbox', 'file', 'tags', 'custom']);

/** The element of one schema field: its control in a field, a group, or a list of rows. */
export function createFieldElement(field: FormFieldSchema, form: Form<Record<string, unknown>>, totalColumns = 12, pathPrefix = ''): HTMLElement {
    const fieldPath = pathPrefix ? `${pathPrefix}.${field.name}` : field.name;

    // ─── Nested group: a fieldset or section with child fields
    if (field.type === 'group' && field.fields) {
        return createGroupElement(field, form, totalColumns, fieldPath);
    }

    // ─── Array list: native rows with add/remove
    if (field.type === 'list' && field.itemFields) {
        return createListElement(field, form, totalColumns, fieldPath, createFieldElement);
    }

    // ─── Regular field
    const wrapper = document.createElement('pdx-form-field');
    wrapper.setAttribute('name', fieldPath);
    if (field.label) wrapper.setAttribute('label', field.label);
    if (field.required) wrapper.setAttribute('required', '');
    if (field.disabled) wrapper.setAttribute('disabled', '');
    if (field.hint) wrapper.setAttribute('hint', field.hint);
    if (field.description) wrapper.setAttribute('description', field.description);

    // Grid column span: explicit size > type default > full width
    const size = field.size ?? (FULL_WIDTH_TYPES.has(field.type) ? totalColumns : totalColumns);
    wrapper.style.gridColumn = `span ${size}`;

    // Multi-value select/lookup → pdx-select (chips); value is an array.
    const isMulti = !!field.multiple && (field.type === 'select' || field.type === 'lookup');
    // Resolve tag: built-in map → custom registry → fallback to pdx-input
    const tag = isMulti ? 'pdx-select' : (TYPE_TAG[field.type] || getFieldTypeTag(field.type) || 'pdx-input');
    const control = document.createElement(tag);
    // Its properties by name: the template sets what an attribute cannot carry (an object, a function,
    // an array) as a property, which an element not upgraded yet keeps for its upgrade.
    const controlProps = control as unknown as Record<string, unknown>;
    control.setAttribute('name', fieldPath);
    if (isMulti) {
        control.setAttribute('multiple', '');
        if (field.type === 'lookup') control.setAttribute('searchable', '');
    }

    // Set type for pdx-input variants
    if (tag === 'pdx-input' && field.type !== 'text') {
        control.setAttribute('type', field.type);
    }
    // A form's date can be typed as well as picked: a data-entry form is filled from the keyboard,
    // and a calendar alone makes a birth date forty years back a hundred clicks.
    if (tag === 'pdx-date-picker') control.setAttribute('editable', '');

    if (field.placeholder) control.setAttribute('placeholder', field.placeholder);
    if (field.disabled) control.setAttribute('disabled', '');
    if (field.readonly) control.setAttribute('readonly', '');
    if (field.required) control.setAttribute('required', '');

    // Checkbox/switch: label goes on the control, not the form-field wrapper
    if (CHECKED_TYPES.has(field.type) && field.label) {
        control.setAttribute('label', field.label);
        wrapper.setAttribute('label', '');  // clear form-field label to avoid duplication
    }

    // The options, under the name each control reads: pdx-autocomplete — a single-value lookup — reads
    // `suggestions`; select, radio group and segmented read `options`. Handed `options`, the lookup
    // would get an expando it never reads, and list nothing; static options are handed to it too.
    // A radio group reads neither: its choices are the `<pdx-radio>` elements it holds, so a radio
    // field's options are written as those. Handed `options`, it got an expando and drew no choice.
    const setOptions = (items: unknown[]): void => {
        if (tag === 'pdx-autocomplete') (control as unknown as { suggestions: unknown[] }).suggestions = items;
        else if (tag === 'pdx-radio-group') {
            control.replaceChildren(...(items as { label: string; value: unknown }[]).map((item) => {
                const radio = document.createElement('pdx-radio');
                radio.setAttribute('value', String(item.value));
                radio.setAttribute('label', item.label);
                return radio;
            }));
        } else (control as unknown as { options: unknown[] }).options = items;
    };

    // Options for select/radio/segmented, and the single-value lookup
    if (field.options && (tag === 'pdx-select' || tag === 'pdx-radio-group' || tag === 'pdx-segmented' || tag === 'pdx-autocomplete')) {
        setOptions(field.options);
    }

    // Server-side / dynamic options for select & lookup (pdx-select / pdx-autocomplete).
    const isOptionControl = tag === 'pdx-select' || tag === 'pdx-autocomplete';
    if (isOptionControl) {
        if (field.labelField) controlProps.labelField = field.labelField;
        if (field.valueField) controlProps.valueField = field.valueField;
        if (field.source) {
            controlProps.source = field.source;        // DataSource object → property
            control.setAttribute('remote', '');
            control.setAttribute('searchable', '');
        }
        if (field.optionsSource) {
            control.setAttribute('searchable', '');
            const loader = field.optionsSource;
            const toOpts = (items: { label: string; value: unknown }[]) => items.map(o => ({ label: o.label, value: o.value }));
            let version = 0;
            let timer: ReturnType<typeof setTimeout> | undefined;
            async function load(query: string, request: number) {
                try {
                    const options = await loader(query);
                    if (request === version) setOptions(toOpts(options));
                } catch (error) {
                    if (request === version) control.dispatchEvent(new CustomEvent('pdx-load-error', { bubbles: true, detail: { error } }));
                }
            }
            void load('', version);
            const onQuery = (e: Event) => {
                const q = (e as CustomEvent).detail?.query ?? (e as CustomEvent).detail?.value ?? '';
                const request = ++version;
                clearTimeout(timer);
                timer = setTimeout(() => { void load(q, request); }, 200);
            };
            onDispose(() => {
                version++;
                clearTimeout(timer);
                control.removeEventListener('pdx-search', onQuery);
                control.removeEventListener('query-change', onQuery);
            });
            control.addEventListener('pdx-search', onQuery); // pdx-select
            control.addEventListener('query-change', onQuery);  // pdx-autocomplete (#481)
        }
    }

    // Extra props — objects/functions (source, loaders) as PROPERTY, not stringified attribute.
    if (field.props) {
        for (const [key, val] of Object.entries(field.props)) {
            if (val !== null && (typeof val === 'object' || typeof val === 'function')) {
                controlProps[key] = val;
            } else if (typeof val === 'boolean') {
                if (val) control.setAttribute(key, '');
            } else {
                control.setAttribute(key, String(val));
            }
        }
    }

    // Bind form field value → control (use resolved dotted path)
    const boundField = formField(form, fieldPath);
    if (boundField) {
        const isChecked = CHECKED_TYPES.has(field.type);

        effect(() => {
            const val = boundField.value();
            const key = isChecked ? 'checked' : 'value';
            const value = isChecked ? !!val : isMulti && !Array.isArray(val)
                ? (val != null && val !== '' ? [val] : []) : val ?? '';
            if (!Object.is(controlProps[key], value)) controlProps[key] = value;
        });

        // Listen for changes from control → form: the control's model event, whose detail is the
        // value (#125), or, for a control with no model yet, its alpha event — text inputs fire
        // pdx-input (per keystroke), others pdx-change (on commit).
        const isText = tag === 'pdx-input' || tag === 'pdx-textarea' || tag === 'pdx-password-input'
            || tag === 'pdx-search-input' || tag === 'pdx-masked-input';
        const changeEvent = isText ? 'pdx-input' : 'pdx-change';
        onControlValue(control, changeEvent, (e) => {
            if (isChecked) return e.detail?.checked ?? false;
            if (isMulti) return e.detail?.values ?? [];
            return e.detail?.value ?? (e.target as { value?: unknown } | null)?.value;
        }, (value) => boundField.onChange(value));

        control.addEventListener('pdx-blur', () => {
            boundField.onBlur();
        });

        // Manual error/touched wiring — pdx-form-field context inject doesn't work
        // for imperatively created elements (getCurrentScope() is null).
        // This replicates what the compiler generates for declarative templates.
        effect(() => {
            const err = boundField.error();
            if (err) {
                wrapper.setAttribute('error', err);
                wrapper.setAttribute('show-error', '');
            } else {
                wrapper.removeAttribute('error');
                wrapper.removeAttribute('show-error');
            }
        });
        effect(() => {
            const touched = boundField.touched();
            if (touched) wrapper.setAttribute('touched', '');
            else wrapper.removeAttribute('touched');
        });
    }

    wrapper.appendChild(control);
    return wrapper;
}

// ─── Nested Group Renderer ──────────────────────────────────

function createGroupElement(
    field: FormFieldSchema,
    form: Form<Record<string, unknown>>,
    totalColumns: number,
    fieldPath: string,
): HTMLElement {
    // When a group is inside a section with the same name, the section already
    // shows the legend — skip the group's own fieldset to avoid duplication.
    // Detect: if field.section === field.name, render as plain div.
    const skipFieldset = !!field.section;

    const wrapper = skipFieldset
        ? document.createElement('div')
        : document.createElement('fieldset');
    wrapper.className = 'pdx-field-group';
    if (!skipFieldset) {
        wrapper.setAttribute('role', 'group');
        if (field.label) wrapper.setAttribute('aria-label', field.label);
    }

    // Grid span
    const size = field.size ?? totalColumns;
    wrapper.style.gridColumn = `span ${size}`;

    // Only show legend when not inside a section (avoids double label)
    if (!skipFieldset && field.label) {
        const legend = document.createElement('legend');
        legend.className = 'pdx-field-group-legend';
        legend.textContent = field.label;
        wrapper.appendChild(legend);
    }

    const content = document.createElement('div');
    content.className = 'pdx-field-group-content';
    content.style.cssText = `display: grid; grid-template-columns: repeat(${totalColumns}, 1fr); gap: var(--pdx-space-md);`;

    // Recursively render child fields with prefixed path
    for (const child of field.fields!) {
        content.appendChild(createFieldElement(child, form, totalColumns, fieldPath));
    }

    wrapper.appendChild(content);
    return wrapper;
}
