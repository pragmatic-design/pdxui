// Only a grid with dialog editing needs the form, footer and overlay.
import { columnsToFormFields, createEditForm, formField } from '@pdxui/core';
import type { AnyColumn, GridContext } from './grid-context';
import { createDefaultEditor } from './grid-edit';
import { recordSourceEdit } from './grid-history';
import { createLazy } from '../shared/lazy-tags';
import { t } from './grid-i18n';
import '../button/pdx-button.pdx';

interface Editor {
    close(): void;
    refresh(rows?: readonly Record<string, unknown>[]): void;
}
const editors = new WeakMap<GridContext, Editor>();

export function closeDialog(gc: GridContext): void {
    editors.get(gc)?.close();
}

export function refreshDialog(gc: GridContext, rows?: readonly Record<string, unknown>[]): void {
    editors.get(gc)?.refresh(rows);
}

export function showDialog(gc: GridContext, rowId: unknown): void {
    if (!gc.grid) return;
    const row = gc.grid.source.getById(rowId) as Record<string, unknown>;
    if (!row) return;

    const source = gc.grid.source;
    const key = gc.getIdField();
    const changed = new Set<string>();
    const controls = new Map<string, HTMLElement>();
    let original = row;
    const cols = gc.grid.columns.peek();
    const form = createEditForm(cols, row);

    // Build dialog DOM
    const dialog = createLazy('pdx-dialog');
    dialog.setAttribute('title', t('edit.dialogTitle'));
    dialog.setAttribute('size', 'md');

    const formEl = document.createElement('div');
    formEl.style.display = 'flex';
    formEl.style.flexDirection = 'column';
    // No gap: each pdx-form-field leaves --pdx-form-field-gap below itself.
    formEl.style.padding = 'var(--pdx-space-md)';

    // Build form fields from columns
    const editableFields = columnsToFormFields(cols);
    for (const fieldSchema of editableFields) {
        const fieldEl = createLazy('pdx-form-field');
        fieldEl.setAttribute('label', fieldSchema.label || fieldSchema.name);
        if (fieldSchema.required) fieldEl.setAttribute('required', '');

        const editor = createDefaultEditor(
            cols.find((c: AnyColumn) => c.field === fieldSchema.name)!,
            row[fieldSchema.name],
            (val: unknown) => {
                formField(form, fieldSchema.name)?.onChange(val);
                if (Object.is(val, original[fieldSchema.name])) changed.delete(fieldSchema.name);
                else changed.add(fieldSchema.name);
            },
            () => {},
            () => {},
        );
        controls.set(fieldSchema.name, editor);
        fieldEl.appendChild(editor);
        formEl.appendChild(fieldEl);
    }

    dialog.appendChild(formEl);

    // Footer buttons
    const footer = document.createElement('div');
    footer.style.display = 'flex';
    footer.style.gap = 'var(--pdx-space-sm)';
    footer.style.justifyContent = 'flex-end';
    footer.style.padding = '0 var(--pdx-space-md) var(--pdx-space-md)';

    const cancelBtn = document.createElement('pdx-button');
    cancelBtn.setAttribute('variant', 'ghost');
    cancelBtn.textContent = t('edit.cancel');
    const frame = requestAnimationFrame(() => dialog.setAttribute('open', ''));
    const close = () => {
        if (editors.get(gc)?.close !== close) return;
        editors.delete(gc);
        cancelAnimationFrame(frame);
        form.dispose();
        dialog.remove();
    };
    function discard() {
        close();
        gc.emit('pdx-row-edit-cancel', { rowId });
    }
    editors.set(gc, {
        close,
        refresh(rows) {
            // Keep the controls mounted during polling. Only a change of
            // identity or editor schema invalidates the open dialog.
            const current = gc.grid;
            if (!current || current.source !== source || key !== gc.getIdField()) return discard();
            const next = rows ? rows.find(item => item[key] === rowId) : source.getById(rowId);
            if (!next) return discard();
            const fields = columnsToFormFields(current.columns.peek());
            if (fields.length !== editableFields.length || editableFields.some(f =>
                !fields.some(next => next.name === f.name && next.type === f.type))) return discard();
            for (const [name, editor] of controls) {
                const value = next[name];
                if (changed.has(name) || Object.is(value, original[name])) continue;
                formField(form, name)?.value.set(value);
                if (editor instanceof HTMLLabelElement) editor.querySelector('input')!.checked = !!value;
                else Object.assign(editor, { value: editor.localName === 'pdx-input' ? String(value ?? '') : value });
            }
            original = next;
        },
    });
    cancelBtn.addEventListener('click', close);
    dialog.addEventListener('open-change', event => {
        if (event.target === dialog && !(event as CustomEvent).detail.value) close();
    });

    const saveBtn = document.createElement('pdx-button');
    saveBtn.setAttribute('variant', 'primary');
    saveBtn.textContent = t('edit.save');
    saveBtn.addEventListener('click', async () => {
        const isValid = await form.validate();
        if (!isValid || editors.get(gc)?.close !== close) return;

        const latest = source.getById(rowId);
        if (!latest || gc.grid?.source !== source) return discard();
        const draft = form.getValues();
        const values = Object.fromEntries(editableFields.map(({ name }) =>
            [name, changed.has(name) ? draft[name] : latest[name]]));
        recordSourceEdit(gc, rowId, () => source.update({ ...latest, ...values }));
        void source.sync();
        close();
        gc.emit('pdx-row-edit-end', { rowId, values });
        gc.forceUpdate();
    });

    footer.appendChild(cancelBtn);
    footer.appendChild(saveBtn);
    dialog.appendChild(footer);

    document.body.appendChild(dialog);
}
