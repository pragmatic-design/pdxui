**Use it when** you write the form by hand: fields laid out in markup, each `<pdx-form-field :field="form.x">`
holding a control bound to the same field, `::value="form.x"`. **Not when** the fields come from a schema
or the grid's `FieldDefinition[]` → `pdx-auto-form`; nor to submit several separate forms together — that
is one `<pdx-form name>` each under `createFormCoordinator()` (recipes: *A long form filled in more than one sitting*).

**Error summary**
- Set `summary="Fields to correct"` to show field errors in registration order. Give each
  control its full dotted `name` as well as its model binding. Selecting a message opens
  the owning tabs. A refused submit focuses the list unless `:scroll-to-error="false"`.
- Use `@snippet issueContent(path, message)` for repeated row labels. On `pdx-reveal`,
  mount the missing field, then call `focusFormField(root, path)` from `@pdxui/ui/form`.
  Use `validateFormGroup(form, ['contact'])` and `formIssues(form, ['contact'])` for a step.

**Pitfalls**
- With `:source` and `record-id`, add `loading-mode="skeleton"` to reserve the real fields during
  the first read. A refresh keeps the draft editable. The record must be in the current page.
  Handle a failed read with `source.error()` and retry with `source.refresh()`.
- Inside `<pdx-form :form>` a control binds its field through its model, `::value="form.x"`, and a form field
  names it, `:field="form.x"`: a control with only a `name` there is `PDX_REMOVED_FORM` (#128).
- A section in its own component declares the form it sits in, `@form form: Values from parent;`, and binds
  the same way: the form is read when asked, since a child can set up before it (#613).
- A `<pdx-field-group>` written in the PARENT does not prefix the controls of a section component inside
  it: put the group in the section.
- Inside a group a field is bound by its full path, `::value="form['customer.email']"`, and its control's `name`
  is the full path too: select `[name="customer.email"]`.
- With `warnUnsaved`, a save from `@pdx-submit` does not tell the form it succeeded: call `form.reset(saved)`
  before navigating away, or the page asks about work it just saved (recipes: *Do not leave with unsaved work*).
- `:source` + `record-id`: the id is tried as written and then as the number it spells, so
  `record-id="1"` finds `{ id: 1 }`.

- For a custom list outside the form, get the errors with `formIssues(form)` from `@pdxui/core`.
  Import `focusFormField` from `@pdxui/ui/form` and call `focusFormField(host, issue.path)`
  from the issue button. Match the field's full `name`. The helper opens owning tabs
  with mounted content. Mount lazy content first. Use `validateFormGroup(form, paths)`
  for one step and `form.validate()` for the whole form.

**Composes with** `pdx-form-field` (error, touched, warning) · `pdx-field-group` (nested `a.b` paths) ·
`pdx-field-list` (repeating rows) · `pdx-form-actions` (the submit bar) · `pdx-wizard` (steps grouped by form).
