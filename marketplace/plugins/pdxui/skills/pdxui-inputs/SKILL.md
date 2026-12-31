---
name: pdxui-inputs
description: "PDX input controls for .pdx forms. Use text, number, masked, password, OTP, localized input, rich text, code editor, block editor, diff viewer, checkbox, radio, switch, select, listbox, autocomplete, date/time/color pickers, recurrence, slider, file upload, file preview and image editor."
---

# UI · Inputs (form controls)

> Every input and selection control.  (39 components)  ·  catalogue generated from the library's custom-elements manifest.
> Cross-cutting playbook, recipes and gotchas: the **`pdxui`** skill.
> **Names.** Bind a prop by its kebab-case name, `:max-height="620"`, `:empty-title="t"`: the component
> receives the camelCase prop (`maxHeight`). In a `.pdx` template the camelCase form, `:maxHeight`, compiles
> to the same binding. **Attr** is the HTML attribute for a static value — `maxheight`, and `max-height` too.

## Components

Each page has the props, events, slots and API, the notes, and the examples of the component's demo.

- [`<pdx-autocomplete>`](references/pdx-autocomplete.md) — Suggestions as you type.
- [`<pdx-block-editor>`](references/pdx-block-editor.md) — Write articles with slash commands, reorder blocks by keyboard or drag, and save versioned documents.
- [`<pdx-cascader>`](references/pdx-cascader.md) — Drill through nested options.
- [`<pdx-checkbox>`](references/pdx-checkbox.md) — On/off box with an indeterminate state.
- [`<pdx-checkbox-group>`](references/pdx-checkbox-group.md) — A managed set of checkboxes.
- [`<pdx-code-editor>`](references/pdx-code-editor.md) — Edit source files with a continuous viewport, find and replace, undo and optional diagnostics.
- [`<pdx-code-viewer>`](references/pdx-code-viewer.md) — Read, search and copy highlighted code, compare files and call attention to specific lines.
- [`<pdx-color-picker>`](references/pdx-color-picker.md) — Choose a color visually.
- [`<pdx-date-picker>`](references/pdx-date-picker.md) — Pick a date from a calendar.
- [`<pdx-diff-viewer>`](references/pdx-diff-viewer.md) — Review source changes side by side or inline, search both versions and open a discussion on any line.
- [`<pdx-file-preview>`](references/pdx-file-preview.md) — Review a local attachment or a stored document before opening or sharing it.
- [`<pdx-file-upload>`](references/pdx-file-upload.md) — Drag-and-drop or browse to upload; an image can be edited before it is added.
- [`<pdx-image-editor>`](references/pdx-image-editor.md) — Crop, straighten, turn, flip, resize, colour, annotate and redact an image, and export it; the edit is a model that reopens. A redaction is in the export only: the source is not changed, so keep only the export where what was hidden matters.
- [`<pdx-input>`](references/pdx-input.md) — Text field with sizes, states and addons.
- [`<pdx-listbox>`](references/pdx-listbox.md) — An inline list to pick one option or several, for a form: groups, a filter, type-ahead.
- [`<pdx-localized-input>`](references/pdx-localized-input.md) — One text in several languages, a tab each, and a dialog to edit them all at once.
- [`<pdx-masked-input>`](references/pdx-masked-input.md) — Input that enforces a fixed format.
- [`<pdx-mention>`](references/pdx-mention.md) — Type @ to mention people.
- [`<pdx-number-input>`](references/pdx-number-input.md) — Numeric field with steppers and formatting.
- [`<pdx-otp-input>`](references/pdx-otp-input.md) — One-time-code entry boxes, masked for a PIN.
- [`<pdx-password-input>`](references/pdx-password-input.md) — Password field with reveal and strength.
- [`<pdx-radio>`](references/pdx-radio.md) — Pick a single option from a set.
- [`<pdx-radio-group>`](references/pdx-radio-group.md) — A managed set of radios.
- [`<pdx-rating>`](references/pdx-rating.md) — Star rating with halves and tooltips.
- [`<pdx-recurrence-editor>`](references/pdx-recurrence-editor.md) — Edit how often something repeats, as an RFC 5545 RRULE, with a summary in words.
- [`<pdx-rich-text>`](references/pdx-rich-text.md) — Format text, add links and insert images.
- [`<pdx-search-input>`](references/pdx-search-input.md) — Search box with clear and shortcuts.
- [`<pdx-segmented>`](references/pdx-segmented.md) — A compact set of exclusive options.
- [`<pdx-select>`](references/pdx-select.md) — A searchable dropdown select.
- [`<pdx-signature-pad>`](references/pdx-signature-pad.md) — Draw or type a signature; the form gets a PNG.
- [`<pdx-slider>`](references/pdx-slider.md) — Pick a number by dragging.
- [`<pdx-switch>`](references/pdx-switch.md) — Toggle a setting on or off.
- [`<pdx-tag-input>`](references/pdx-tag-input.md) — Type to add removable tags.
- [`<pdx-textarea>`](references/pdx-textarea.md) — Multi-line text input that can auto-grow.
- [`<pdx-time-picker>`](references/pdx-time-picker.md) — Set hours and minutes.
- [`<pdx-toggle>`](references/pdx-toggle.md) — A pressable on/off button.
- [`<pdx-toggle-group>`](references/pdx-toggle-group.md) — Exclusive or multi-select set of toggles.
- [`<pdx-transfer>`](references/pdx-transfer.md) — Move items between two lists.
- [`<pdx-tree-select>`](references/pdx-tree-select.md) — Select from a tree of options.
