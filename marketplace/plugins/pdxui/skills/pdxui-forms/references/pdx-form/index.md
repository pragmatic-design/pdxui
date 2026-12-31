# Form

Use a form to coordinate input values, validation and submission. A single filter can bind directly to a signal.

Start with [a complete form and draft saver](../../recipes/save-draft.md). Bind the form to `:form` and the model to `::value`.
Use `@pdx-submit` for the final validated submission.

- Read the snapshot from `form.getValues()`. A field is not a callable signal.
- Keep the draft button `type="button"` so it cannot also submit the form.

[Complete API and all examples](../pdx-form.md)

## Examples by task

- [1. Prefill / Update Mode](prefill-update-mode.md)
- [2. Validation i18n](validation-i18n.md)
- [3. Tab / Wizard Form](tab-wizard-form.md)
- [4. Field Arrays (Dynamic Rows)](field-arrays-dynamic-rows.md)
- [5. Async Validation](async-validation.md)
- [6. Cross-Field Validation](cross-field-validation.md)
- [7. Nested Forms (Coordinator)](nested-forms-coordinator.md)
- [1. Order Edit (JSON Schema with Nested DTO)](order-edit-json-schema-with-nested-dto.md)
- [2. Declarative Composition (Template)](declarative-composition-template.md)
- [3. Wizard Layout](wizard-layout.md)
- [4. Display Modes](display-modes.md)
- [5. JSON vs Declarative](json-vs-declarative.md)
- [1. Basic Form (Bound Through the Model)](basic-form-bound-through-the-model.md)
- [Skeleton loading for a grid and two forms](skeleton-loading-for-a-grid-and-two-forms.md)
- [2. Nested DTO (Field Groups)](nested-dto-field-groups.md)
- [3. Validation Modes](validation-modes.md)
- [4. Warning Rules (Non-Blocking)](warning-rules-non-blocking.md)
- [5. Programmatic Form (Code API)](programmatic-form-code-api.md)
- [6. DataSource Integration (SessionStorage)](datasource-integration-sessionstorage.md)
- [7. Form Template (JSON Schema)](form-template-json-schema.md)
- [8. All Control Types in Form](all-control-types-in-form.md)
- [9. A Save the Server Refuses](a-save-the-server-refuses.md)
