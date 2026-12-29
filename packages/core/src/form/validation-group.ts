import { FORM_INTERNALS, formFieldNames, type Form, type FormInternals } from './form';

type AnyRecordForm = Form<Record<string, unknown>>;

// Index the requested paths once per pass. Walk only at segment boundaries,
// so a group named "items.1" never includes "items.10".
function inGroup(names: readonly string[]): (path: string) => boolean {
    const group = new Set(names);
    return path => {
        if (group.has(path)) return true;
        for (let dot = path.indexOf('.'); dot >= 0; dot = path.indexOf('.', dot + 1)) {
            if (group.has(path.slice(0, dot))) return true;
        }
        return false;
    };
}

/** Read the current field errors in form order, optionally restricted to fields or subtrees. */
export function formIssues(form: AnyRecordForm, names?: readonly string[]): { path: string; message: string }[] {
    const errors = form.errors();
    const matches = names && inGroup(names);
    const paths = Object.keys(errors).filter(path => errors[path] && (!matches || matches(path)));
    const issue = (path: string) => ({ path, message: errors[path]! });
    if (paths.length < 2) return paths.map(issue);

    // Transport order and validation completion order need not match field order.
    // Keep unregistered paths from custom form rules after the mounted model.
    const pending = new Set(paths);
    const issues = [];
    for (const path of formFieldNames(form)) {
        if (pending.delete(path)) issues.push(issue(path));
        if (!pending.size) return issues;
    }
    for (const path of pending) issues.push(issue(path));
    return issues;
}

/**
 * Touch and validate the current fields under the given paths without simulating blur.
 * A group includes its dotted descendants, including rows added since the previous check.
 */
export async function validateFormGroup(form: AnyRecordForm, names: readonly string[]): Promise<boolean> {
    const internals = (form as { [FORM_INTERNALS]?: FormInternals })[FORM_INTERNALS];
    if (!internals?.validateFields) {
        await form.validate();
        return !formIssues(form, names).length;
    }
    const fields = formFieldNames(form).filter(inGroup(names));
    return fields.length === 0 || internals.validateFields(fields);
}
