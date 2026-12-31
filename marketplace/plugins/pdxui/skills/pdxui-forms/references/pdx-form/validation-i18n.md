# 2. Validation i18n

Switch language to see validation messages change. Uses `setValidationLocale()` with a custom resolver.

[All tasks](index.md) · [Component API](../pdx-form.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-block">
  <div class="demo-toolbar">
    <button size="sm" :class="langBtnEn()" @click="setLang('en')">English</button>
    <button size="sm" :class="langBtnIt()" @click="setLang('it')">Italiano</button>
    <button size="sm" :class="langBtnDe()" @click="setLang('de')">Deutsch</button>
  </div>

  <pdx-form :form="i18nForm">
    <div class="form-grid-2">
      <pdx-form-field :field="i18nForm.username" label="Username" required>
        <pdx-input name="username" ::value="i18nForm.username" placeholder="min 3 chars"></pdx-input>
      </pdx-form-field>
      <pdx-form-field :field="i18nForm.email" label="Email" required>
        <pdx-input name="email" ::value="i18nForm.email" type="email" placeholder="name@example.com"></pdx-input>
      </pdx-form-field>
    </div>
    <pdx-form-field :field="i18nForm.age" label="Age" required>
      <pdx-number-input name="age" ::value="i18nForm.age" :min="0" :max="150"></pdx-number-input>
    </pdx-form-field>
    <button type="submit" class="pdx-primary" size="sm">Validate</button>
  </pdx-form>
</div>
```

```js
import { createForm, setValidationLocale, required, minLength, email, min } from '@pdxui/core';

// ─── 2. Validation i18n ───
const translations = { en: { 'validation.required': '{field} is required', 'validation.email': 'Invalid email address', 'validation.minLength': 'Must be at least {min} characters', 'validation.min': 'Must be at least {min}' }, it: { 'validation.required': '{field} è obbligatorio', 'validation.email': 'Indirizzo email non valido', 'validation.minLength': 'Minimo {min} caratteri', 'validation.min': 'Deve essere almeno {min}' }, de: { 'validation.required': '{field} ist erforderlich', 'validation.email': 'Ungültige E-Mail-Adresse', 'validation.minLength': 'Mindestens {min} Zeichen', 'validation.min': 'Muss mindestens {min} sein' } };

let currentLang = $signal('en');

function setLang(lang) { currentLang = lang; const dict = translations[lang] || translations.en; setValidationLocale((key, params) => { const tmpl = dict[key]; if (!tmpl) return undefined; const merged = Object.assign({ field: 'This field' }, params || {}); return tmpl.replace(/\{(\w+)\}/g, (_, k) => String(merged[k] ?? k)); }); i18nForm.validate(); }
function langBtnEn() { return currentLang === 'en' ? 'pdx-primary' : 'pdx-outline'; }
function langBtnIt() { return currentLang === 'it' ? 'pdx-primary' : 'pdx-outline'; }
function langBtnDe() { return currentLang === 'de' ? 'pdx-primary' : 'pdx-outline'; }

const i18nForm = createForm({ initialValues: { username: '', email: '', age: 0 }, validators: { username: [required('validation.required'), minLength(3, 'validation.minLength')], email: [required('validation.required'), email('validation.email')], age: [min(1, 'validation.min')] }, validateOn: 'onChange' });

setLang('en');
```
