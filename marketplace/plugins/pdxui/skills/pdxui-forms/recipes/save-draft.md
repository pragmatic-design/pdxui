# Save a draft while editing continues

Use one `createDraftSaver` per record. It serializes requests and keeps only the
latest waiting snapshot. For a form with a single final submit, prefer `@pdx-submit`.

```pdx
<template>
  <pdx-form :form="draft">
    <pdx-form-field label="Title" :field="draft.title">
      <pdx-input ::value="draft.title" />
    </pdx-form-field>
    <pdx-button type="button" @click="save">Save draft</pdx-button>
    @if (writer.saving()) { <output>Saving…</output> }
    @if (writer.error()) { <p role="alert">Save failed. Try again.</p> }
  </pdx-form>
</template>
<script>
import { createForm, createDraftSaver, onDestroy } from '@pdxui/core';

const draft = createForm({ initialValues: { title: '' } });
const writer = createDraftSaver({ title: '' }, async (snapshot, signal) => {
  const response = await fetch('/drafts/1', {
    method: 'PUT', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  if (!response.ok) throw new Error('Save failed');
});
onDestroy(writer.dispose);
function save() { void writer.save(draft.getValues()); }
</script>
```

Pass a fresh snapshot on each save and dispose the writer before switching records.
A failed request stops the queue. Retry the current values explicitly. Avoid resetting
the form to an older response while the user is still editing.

[Form API and examples](../references/pdx-form.md)
