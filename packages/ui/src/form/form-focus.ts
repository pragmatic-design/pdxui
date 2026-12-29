// A summary can live outside the form. Look up the current controls for each
// click so reordered array rows and replaced forms need no registration.
type TabHost = HTMLElement & { select(value: string): void };

/**
 * Focus the first enabled, mounted control named by a form issue. Open its
 * owning PDX tabs from the outside in. Returns false if the field is absent
 * or unavailable. For lazy panels and closed drawers, mount the controls first.
 */
export function focusFormField(root: HTMLElement, path: string): boolean {
    if (!path || !root.isConnected) return false;
    for (const field of root.querySelectorAll<HTMLElement>('[name]')) {
        if (field.getAttribute('name') !== path) continue;
        if (field.matches('input[type=hidden], fieldset, form, pdx-form, pdx-field-group, pdx-form-section, :disabled, [disabled], [aria-disabled=true]')) continue;
        if (focusControl(root, field)) return true;
    }
    return false;
}

function focusControl(root: HTMLElement, field: HTMLElement): boolean {
    const route: { host: TabHost; key: string }[] = [];
    for (let node = field.parentElement; node && node !== root; node = node.parentElement) {
        const key = node.getAttribute('data-tab-panel');
        if (!key) continue;
        const host = node.closest<TabHost>('pdx-tabs');
        if (!host || !root.contains(host) || typeof host.select !== 'function') continue;
        const tab = Array.from(host.querySelectorAll('[data-tab]')).find(el =>
            el.getAttribute('data-tab') === key && el.closest('pdx-tabs') === host);
        if (!tab || tab.matches('[disabled], [aria-disabled=true]')) return false;
        if (tab.getAttribute('aria-selected') !== 'true') route.push({ host, key });
    }
    for (const { host, key } of route.reverse()) host.select(key);
    field.focus();
    if (!field.matches(':focus-within')) {
        field.querySelector<HTMLElement>('input:not([type=hidden], :disabled), textarea:enabled, select:enabled, [tabindex="0"]')?.focus();
    }
    return field.matches(':focus-within');
}
