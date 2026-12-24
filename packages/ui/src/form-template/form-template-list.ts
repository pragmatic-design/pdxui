// pdx-form-template's list field: its rows of the item's fields, with add and remove, and the validators
// and defaults a new row's fields are made with (#1210).

import { GLYPH_CLOSE, glyphElement } from '../shared/glyph-data';
import { collectDisposers, onDispose, untracked, effect, FORM_INTERNALS, formFieldValidators, getComponentString } from '@pdxui/core';
import type { Form, FormFieldSchema, FormInternals } from '@pdxui/core';
import { format, uiAttr, uiText } from '../shared/i18n';
import type { createFieldElement } from './form-template-fields';
// The DOM it builds draws with the CSS-only tier's buttons sheet, which base.css does not carry (#1564).
import '@pdxui/design/surfaces/buttons.css';

// ─── Array List Renderer ────────────────────────────────────

/** A list field: its rows, each a line of the item's fields, with add and remove. */
export function createListElement(
    field: FormFieldSchema,
    form: Form<Record<string, unknown>>,
    totalColumns: number,
    fieldPath: string,
    makeField: typeof createFieldElement,
): HTMLElement {
    const internals = (form as { [FORM_INTERNALS]?: FormInternals })[FORM_INTERNALS];
    const itemFields = field.itemFields!;
    const itemDefault = field.itemDefault ?? {};
    const minItems = field.minItems ?? 0;
    const maxItems = field.maxItems ?? 999;

    const wrapper = document.createElement('div');
    wrapper.className = 'pdx-field-list';
    wrapper.style.gridColumn = `span ${field.size ?? totalColumns}`;

    // Count existing items
    function getItemCount(): number {
        if (!internals) return 0;
        const paths = internals.getFieldPaths();
        const prefix = fieldPath + '.';
        let maxIdx = -1;
        for (const p of paths) {
            if (p.startsWith(prefix)) {
                const idx = parseInt(p.slice(prefix.length).split('.')[0], 10);
                if (!isNaN(idx) && idx > maxIdx) maxIdx = idx;
            }
        }
        return maxIdx + 1;
    }

    // Grid template: 1fr per field + 40px for actions button
    const gridCols = itemFields.map(() => '1fr').join(' ') + ' 40px';

    let disposeRows: (() => void) | undefined;
    onDispose(() => disposeRows?.());
    function renderList(): void {
        disposeRows?.();
        [, disposeRows] = collectDisposers(buildRows);
    }

    function buildRows(): void {
        wrapper.innerHTML = '';
        const count = getItemCount();

        // Header: label + add button, same row
        const header = document.createElement('div');
        header.className = 'pdx-field-list-header';
        header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--pdx-space-sm);';
        // Skip label when inside a section (section legend already shows the title)
        if (field.label && !field.section) {
            const lbl = document.createElement('span');
            lbl.className = 'pdx-field-list-label';
            lbl.style.cssText = 'font-weight: var(--pdx-weight-semibold); font-size: var(--pdx-text-sm);';
            lbl.textContent = field.label;
            header.appendChild(lbl);
        }
        if (count < maxItems) {
            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'pdx-outline';
            addBtn.setAttribute('size', 'sm');
            uiText(addBtn, getComponentString('form-template', 'list.add'));
            addBtn.addEventListener('click', () => {
                if (!internals) return;
                const idx = getItemCount();
                for (const f of itemFields) {
                    const validators = formFieldValidators(f);
                    internals.addField(`${fieldPath}.${idx}.${f.name}`, itemDefault[f.name] ?? getFieldDefault(f.type), validators);
                }
                renderList();
            });
            header.appendChild(addBtn);
        }
        wrapper.appendChild(header);

        // Column headers — grid row matching data rows
        if (count > 0) {
            const colHeader = document.createElement('div');
            colHeader.className = 'pdx-field-list-columns';
            colHeader.style.cssText = `display: grid; grid-template-columns: ${gridCols}; gap: var(--pdx-space-sm); padding: var(--pdx-space-xs) 0; border-bottom: 2px solid var(--pdx-color-border); margin-bottom: var(--pdx-space-xs);`;
            for (const f of itemFields) {
                const col = document.createElement('span');
                col.style.cssText = 'font-size: var(--pdx-text-xs); font-weight: var(--pdx-weight-semibold); color: var(--pdx-color-muted); text-transform: uppercase; letter-spacing: 0.04em;';
                col.textContent = f.label || f.name;
                colHeader.appendChild(col);
            }
            // Actions column header (empty)
            const actCol = document.createElement('span');
            colHeader.appendChild(actCol);
            wrapper.appendChild(colHeader);
        }

        // Rows — each row is a grid matching column headers
        for (let i = 0; i < count; i++) {
            const row = document.createElement('div');
            row.className = 'pdx-field-list-row';
            row.style.cssText = `display: grid; grid-template-columns: ${gridCols}; gap: var(--pdx-space-sm); align-items: center; padding: var(--pdx-space-xs) 0; border-bottom: 1px solid var(--pdx-color-border);`;

            for (const f of itemFields) {
                const cell = document.createElement('div');
                cell.className = 'pdx-field-list-cell';
                // Use the same model binding, option loader and cleanup as a standalone
                // control. The header labels the column, the accessible name includes the row.
                const fieldWrapper = makeField({ ...f, label: '' }, form, totalColumns, `${fieldPath}.${i}`);
                fieldWrapper.setAttribute('a11y-label', format(getComponentString('form-template', 'list.cell')(),
                    { label: f.label || f.name, n: i + 1 }));
                cell.appendChild(fieldWrapper);
                row.appendChild(cell);
            }

            // Remove button
            if (count > minItems) {
                const actCell = document.createElement('div');
                actCell.className = 'pdx-field-list-cell pdx-field-list-cell-actions';
                const rmBtn = document.createElement('button');
                rmBtn.type = 'button';
                rmBtn.className = 'pdx-ghost pdx-danger';
                rmBtn.setAttribute('size', 'sm');
                rmBtn.replaceChildren(glyphElement(GLYPH_CLOSE));
                uiAttr(rmBtn, 'title', getComponentString('form-template', 'list.remove'));
                uiAttr(rmBtn, 'aria-label', () => format(getComponentString('form-template', 'list.removeLine')(), { n: i + 1 }));
                const idx = i;
                rmBtn.addEventListener('click', () => {
                    if (!internals) return;
                    const hadFocus = wrapper.contains(document.activeElement);
                    internals.removeFields(`${fieldPath}.${idx}`);
                    for (let j = idx + 1; j < count; j++) {
                        internals.renameFields(`${fieldPath}.${j}`, `${fieldPath}.${j - 1}`);
                    }
                    renderList();
                    // The list is rebuilt, so the focused button is gone and focus would fall to <body>: it
                    // goes to the first field of the row now in that place, else of the row before,
                    // else to "+ Add".
                    if (hadFocus) focusAfterRemoval(idx);
                });
                actCell.appendChild(rmBtn);
                row.appendChild(actCell);
            }

            wrapper.appendChild(row);
        }

        // Empty state
        if (count === 0) {
            const empty = document.createElement('div');
            empty.className = 'pdx-field-list-empty';
            uiText(empty, getComponentString('form-template', 'list.empty'));
            wrapper.appendChild(empty);
        }
    }

    /** After row `idx` went: the first field of the row now there, of the previous row, or "+ Add". */
    function focusAfterRemoval(idx: number): void {
        const rows = wrapper.querySelectorAll<HTMLElement>('.pdx-field-list-row');
        const row = rows[Math.min(idx, rows.length - 1)];
        const first = row?.querySelector<HTMLElement>('input, textarea, select, button, [tabindex]:not([tabindex="-1"])');
        (first ?? wrapper.querySelector<HTMLElement>('.pdx-field-list-header button'))?.focus();
    }

    // Re-render when field structure changes externally (e.g., form.reset())
    if (internals?.fieldVersion) {
        effect(() => {
            internals.fieldVersion(); // subscribe to changes
            untracked(renderList);
        });
    } else renderList();

    return wrapper;
}

function getFieldDefault(type: string): unknown {
    switch (type) {
        case 'checkbox': case 'switch': return false;
        case 'number': case 'slider': case 'rating': return 0;
        case 'tags': return [];
        default: return '';
    }
}
