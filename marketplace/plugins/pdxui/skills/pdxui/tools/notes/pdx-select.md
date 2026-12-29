**Every select is a combobox.** The element that takes focus has `role="combobox"`: the trigger, or
the search input when `searchable` puts it in the trigger (the trigger around it then has no role).
It carries `aria-expanded`, `aria-controls` (the listbox) and, while the list is open,
`aria-activedescendant` naming the highlighted option. The open list is `role="listbox"` with
`role="option"` rows. A test finds a select by its name: `getByRole('combobox', { name: 'Country' })`.

**Off-page selection.** Use `createLookupSource({ key, search, byId })` from
`@pdxui/core` when an edit form stores an ID outside the results page. Pass
each AbortSignal to the transport. Give each field its own lookup. Bind
`<pdx-select searchable label="Customer" :lookup="customers" ::value="customerId" label-field="name" value-field="id" />`.
Match value-field to the provider key. The select resolves the saved ID,
requests suggestions only while open and preserves server ranking even
for an ID or alias. No other search or selection handlers are needed.
Use selected() to read the record. Check missing() separately from error()
before saving. Multiple selection uses source or options. See Data and
the Select order example for the complete provider.
Use createOptionsSource for a small complete list.

**Name it.** The `label` prop names it; so does the label of an enclosing `pdx-form-field`, a
`pdx-label` right before it, or a `<label for>` the select's id. Without one, a searchable select is
an unnamed combobox and a plain one is named by its current value.

**Keyboard.** ↓ / ↑ / Enter / Space open the list on the selected option. Without `searchable`, a
letter moves to the next option that starts with it: on a closed select it picks that option, as a
native `<select>` does.

**Use it when** the value is one (with `multiple`, several) of a known list: static `options` or a
`DataSource`. **Not when** the user may type a value that is not in the list → `pdx-autocomplete`, whose
value is free text; the options are a hierarchy → `pdx-tree-select`; the rows to pick from are a searched,
paged table → `pdx-relation-picker`.

**Pitfalls**
- `value-change` carries `{ value }`: the option's value, or with `multiple` the array of values; a clear
  writes `null` or `[]`. The option itself is `el.selectedItem` (the options, with `multiple`).
- With `multiple`, `el.value` is the ARRAY, and a native form receives one entry per value under the
  select's `name` (`formData.getAll(name)`), as from a native multi-select. With nothing chosen, a single
  select submits an empty entry.
- `creatable` makes the typed text both value and label and emits `pdx-create`; storing the new option is yours.
- Over 100 options the list virtualizes by itself.

**Composes with** `pdx-form` + `pdx-form-field` (bound through its model, `::value="f.x"`; the field's label names it) · `pdx-data-source`
(injected when the select sits inside one).
