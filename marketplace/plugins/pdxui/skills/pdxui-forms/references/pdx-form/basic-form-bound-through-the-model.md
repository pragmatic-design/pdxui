# 1. Basic Form (Bound Through the Model)

Bind each control to its field with `::value="form.field"`: the binding writes the field through the control's `value-change`, marks the control invalid or required, and touches the field when the control is left.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <pdx-form :form="basicForm" @pdx-submit="saveBasic">
    <pdx-form-field :field="basicForm.name" label="Full Name" required>
      <pdx-input name="name" ::value="basicForm.name" placeholder="John Doe"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.email" label="Email" required>
      <pdx-input name="email" ::value="basicForm.email" type="email" placeholder="john@example.com"></pdx-input>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.bio" label="Bio">
      <pdx-textarea name="bio" ::value="basicForm.bio" placeholder="Tell us about yourself..." rows="3"></pdx-textarea>
    </pdx-form-field>

    <pdx-form-field :field="basicForm.notifications" label="">
      <pdx-switch name="notifications" ::checked="basicForm.notifications" label="Email notifications"></pdx-switch>
    </pdx-form-field>

    <pdx-form-actions submitLabel="Save Profile" resetLabel="Reset"></pdx-form-actions>
  </pdx-form>

  <div class="form-status">
    <span :class="basicDirtyClass()" :textContent="basicDirtyText()"></span>
    <span :class="basicValidClass()" :textContent="basicValidText()"></span>
    <span class="form-status-badge" :textContent="basicStateText()"></span>
  </div>
</div>
```

```js
// Helper functions for template — :textContent="${fn}" binds reactively via the template engine.
// Each helper includes the label text so the binding is a simple function reference (no arrow wrapper).
function basicDirtyText() { return 'Dirty: ' + (basicForm.dirty() ? 'Yes' : 'No'); }

function basicValidText() { return 'Valid: ' + (basicForm.valid() ? 'Yes' : 'No'); }
function basicStateText() { return 'State: ' + basicForm.state(); }
function basicDirtyClass() { return 'form-status-badge' + (basicForm.dirty() ? ' active' : ''); }
function basicValidClass() { return 'form-status-badge' + (basicForm.valid() ? ' success' : ' error'); }

// ─── 1. Basic Form (via @form rune) ───
@form basicForm: {
  name: string { required },
  email: string { required, email },
  bio?: string,
  notifications: boolean
}

// Submit through the form: validates, and the State badge above shows submitting → success.
// The save is simulated — a real app awaits its API here.
const saveBasic = basicForm.handleSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 400));
});
```
