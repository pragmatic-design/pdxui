# 8. All Control Types in Form

Every pdx-* value control binds a form field through its model.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <pdx-form :form="allTypesForm">
    <div class="form-grid-2">
      <pdx-form-field :field="allTypesForm.text" label="Text Input">
        <pdx-input name="text" ::value="allTypesForm.text" placeholder="Text"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.password" label="Password">
        <pdx-password-input name="password" ::value="allTypesForm.password" placeholder="Password"></pdx-password-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.number" label="Number">
        <pdx-number-input name="number" ::value="allTypesForm.number"></pdx-number-input>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.slider" label="Slider">
        <pdx-slider name="slider" ::value="allTypesForm.slider" :min="0" :max="100"></pdx-slider>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.rating" label="Rating">
        <pdx-rating name="rating" ::value="allTypesForm.rating"></pdx-rating>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.color" label="Color">
        <pdx-color-picker name="color" ::value="allTypesForm.color" inline></pdx-color-picker>
      </pdx-form-field>
    </div>

    <pdx-form-field :field="allTypesForm.textarea" label="Textarea">
      <pdx-textarea name="textarea" ::value="allTypesForm.textarea" rows="2" placeholder="Multi-line text"></pdx-textarea>
    </pdx-form-field>

    <div class="form-grid-2">
      <pdx-form-field :field="allTypesForm.checkbox" label="">
        <pdx-checkbox name="checkbox" ::checked="allTypesForm.checkbox" label="I agree to terms"></pdx-checkbox>
      </pdx-form-field>
      <pdx-form-field :field="allTypesForm.switch" label="">
        <pdx-switch name="switch" ::checked="allTypesForm.switch" label="Enable feature"></pdx-switch>
      </pdx-form-field>
    </div>

    <pdx-form-actions submitLabel="Submit All" resetLabel="Reset All"></pdx-form-actions>
  </pdx-form>
</div>
```

```js
import { createForm } from '@pdxui/core';

// ─── 7. All Types Form ───
const allTypesForm = createForm({
  initialValues: {
    text: '', password: '', number: 0, slider: 50, rating: 3,
    color: '#3b82f6', textarea: '', checkbox: false, switch: true,
  },
});
```
