// What a bulk action's `run` reported (#1917), drawn into the bar's result part. A chunk of its own,
// loaded the first time a run reports: a bar whose actions report nothing never carries it, and the
// result part it draws into is in the bar from the start, so the status it becomes is announced.

import { uiString, uiText, format } from '../shared/i18n';
import './bulk-actions-strings';
import type { BulkOutcome } from './bulk-actions-types';
// Retry failed is a `pdx-outline` button: the sheet of the CSS-only tier that paints it, which this
// chunk carries itself since it loads on its own.
import '@pdxui/design/surfaces/buttons.css';

/** How many succeeded, and the items that failed. */
export interface BulkResult { ok: number; failed: BulkOutcome[] }

/**
 * Draw `result` into `el`, the result part: the summary, then, while an item failed, the failed
 * items with their reason and Retry failed. `null` empties and hides it. The part is an alert while
 * an item failed and a status otherwise. A focus inside it stays there: on Retry failed while it is
 * drawn again, on the part itself, which says what happened, when nothing failed any more.
 */
export function drawBulkResult(el: HTMLElement, result: BulkResult | null, retry: () => void): void {
    const hadFocus = el.contains(document.activeElement);
    el.textContent = '';
    el.hidden = result === null;
    if (!result) return;
    const failed = result.failed;
    if (hadFocus && !failed.length) el.focus();
    el.setAttribute('role', failed.length ? 'alert' : 'status');

    const summary = document.createElement('span');
    summary.className = 'pdx-bulk-result-summary';
    uiText(summary, () => {
        const done = format(uiString('bulk-actions', 'succeeded'), { count: result.ok });
        return failed.length ? `${done}, ${format(uiString('bulk-actions', 'failed'), { count: failed.length })}` : done;
    });
    el.append(summary);
    if (!failed.length) return;

    const list = document.createElement('ul');
    list.className = 'pdx-bulk-result-failed';
    list.style.cssText = 'margin:var(--pdx-space-xs) 0;padding-inline-start:1.25rem';
    for (const item of failed) {
        const li = document.createElement('li');
        uiText(li, () => (item.reason
            ? format(uiString('bulk-actions', 'failedItem'), { id: String(item.id), reason: item.reason })
            : String(item.id)));
        list.append(li);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pdx-outline';
    button.setAttribute('size', 'sm');
    button.dataset.part = 'retry';
    uiText(button, () => uiString('bulk-actions', 'retryFailed'));
    button.addEventListener('click', retry);
    el.append(list, button);
    if (hadFocus) button.focus();
}
