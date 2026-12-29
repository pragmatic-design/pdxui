### `<pdx-captcha>`

Load an optional challenge or accessible alternative on request and submit a short-lived response for server verification.

Use a named CaptchaProvider with mount(container, context) and a separate
accessible alternative. Load the SDK inside mount and return its cleanup.
Check context.signal.aborted after loading. Disable the SDK's own hidden input.
Call context.complete(response, remainingMilliseconds), context.expire() or
context.fail(). Each new activation revokes the previous response.

The browser's ready state only enables submission. Verify the response on the
server before writing. Never ship a server secret, persist the proof or log it.
The default name is captcha. Native forms include a single response field.
With pdx-form, keep the proof out of saved values and read getResponse() at
submit time. Stop if null. Call reset() after every attempt. See the permissions
guide for a provider and server example. Use createCaptcha() for a custom view.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `provider` | — | import('@pdxui/core').CaptchaProvider \| null | `null` | A named provider. The SDK is loaded by its mount function after explicit activation. |
| `alternative` | — | import('@pdxui/core').CaptchaProvider \| null | `null` | An independently verified accessible method. May also be used alone. |
| `name` | `name` | string | `'captcha'` | Response field in a native form. |
| `required` | `required` | boolean | `true` | Marks the field as required. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `state` | `state` | import('@pdxui/core').CaptchaState | `'idle'` | The lifecycle only. Restoring a status cannot restore a previous response. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `getResponse()` | Read the current response for a custom submit handler. Verify it on the server. |
| `reset()` | Revoke any response after submitting, including after server rejection. |

**Events:** `state-change` → `detail: { value: import('@pdxui/core').CaptchaState }` — Fired when the component writes `state`. Does not bubble.

**Renders:** roles `status`

**Parts:** `[data-part="panel"]` — Verification panel.; `[data-part="message"]` — Icon and status.; `[data-part="icon"]` — Decorative shield.; `[data-part="status"]` — Live announcement without the response.; `[data-part="actions"]` — Choice of verification method.; `[data-part="primary"]` — Provider action or cancellation.; `[data-part="alternative"]` — Accessible alternative or cancellation.; `[data-part="surface"]` — Provider-owned widget container.

**Form:** form-associated — inside a `<form>` it submits its value under its `name`, `form.reset()` restores the value it mounted with, and `required` / `error` set its validity.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Request a callback** — Choose a challenge or an email link. Only the chosen method starts. Both are simulations on this page. No provider is contacted and no email is sent.

```html
<form @submit.prevent="send($event)" @reset="result = ''">
  <fieldset>
    <legend class="pdx-txt-small">Verify before sending</legend>
    <pdx-captcha name="proof" :provider="challenge" :alternative="email"></pdx-captcha>
  </fieldset>
  <div class="actions">
    <button type="submit" class="pdx-primary">Send request</button>
    <button type="reset" class="pdx-outline">Clear form</button>
  </div>
  <output>{{ result }}</output>
</form>
```

```js
import '@pdxui/design/surfaces/buttons.css';
import type { CaptchaProvider } from '@pdxui/core';
let result = $signal('');

// Local fixtures only. A production adapter loads its widget inside mount.
function local(label: string, action: string, response: string): CaptchaProvider {
  return {
    label,
    mount(container, context) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pdx-outline';
      button.textContent = action;
      button.addEventListener('click', () => {
        button.disabled = true;
        context.complete(response, 60000);
      }, { signal: context.signal });
      container.append(button);
    },
  };
}
const challenge = local('Local challenge', 'Complete demo challenge', 'local-challenge');
const email = local('Use email', 'Confirm demo link', 'local-email');

function send(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement;
  const data = new FormData(form);
  if (!data.get('proof')) return;
  // A real endpoint verifies the proof before it schedules anything.
  form.reset();
  result = 'Demo request accepted. The response has been cleared.';
}
```

**Try a sequence puzzle** — This puzzle runs locally to demonstrate the interaction. A script can read its answer. For real abuse protection, mount your provider and verify its single-use token on your server before accepting a request. Always offer an accessible alternative.

```html
<p>Choose the next number. The challenge changes after a wrong answer. You can use the simulated email link instead.</p>
<pdx-captcha :provider="puzzle" :alternative="email" />
<p class="pdx-txt-small pdx-ink-muted">This puzzle runs locally to demonstrate the interaction. A script can read its answer. For real abuse protection, mount your provider and verify its single-use token on your server before accepting a request. Always offer an accessible alternative.</p>
```

```js
import '@pdxui/design/surfaces/buttons.css';
import type { CaptchaProvider } from '@pdxui/core';
function local(label: string, action: string, response: string): CaptchaProvider {
  return {
    label,
    mount(container, context) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pdx-outline';
      button.textContent = action;
      button.addEventListener('click', () => {
        button.disabled = true;
        context.complete(response, 60000);
      }, { signal: context.signal });
      container.append(button);
    },
  };
}
const email = local('Use email', 'Confirm demo link', 'local-email');
const puzzle: CaptchaProvider = {
  label: 'Solve a sequence',
  mount(container, context) {
    const prompt = document.createElement('p');
    prompt.setAttribute('role', 'status');
    const choices = document.createElement('div');
    choices.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--pdx-space-xs)';
    const answers = [0, 1, 2].map(() => document.createElement('button'));
    let correct = 0;
    function ask(retry: boolean) {
      const first = 1 + Math.floor(Math.random() * 7);
      const step = 2 + Math.floor(Math.random() * 4);
      const series = [first, first + step, first + step * 2];
      prompt.textContent = (retry ? 'Try another sequence. ' : '') + series.join(', ') + ', ?';
      correct = Math.floor(Math.random() * 3);
      answers.forEach((button, index) => {
        button.textContent = String(first + step * 3 + index - correct);
      });
    }
    answers.forEach((button, index) => {
      button.type = 'button';
      button.className = 'pdx-outline';
      button.addEventListener('click', () => {
        if (index !== correct) { ask(true); return; }
        context.complete('local-sequence', 60000);
      }, { signal: context.signal });
      choices.append(button);
    });
    ask(false);
    container.append(prompt, choices);
  },
};
```

**Recover from expiry and rejection** — Start a local check and use the controls to simulate the provider. The first submission is rejected. Get a fresh response and send again to see the accepted state.

```html
<pdx-captcha :provider="provider" :ref="field" ::state="status"></pdx-captcha>
<div class="actions">
  @if (status === 'pending') {
    <button type="button" class="pdx-outline" @click="issue()">Issue response</button>
    <button type="button" class="pdx-outline" @click="simulateFailure()">Simulate failure</button>
  }
  @if (status === 'ready') {
    <button type="button" class="pdx-outline" @click="expire()">Expire response</button>
  }
  <button type="button" class="pdx-primary" :disabled="status !== 'ready'" @click="submit()">Try sending</button>
</div>
<output>{{ result }}</output>
```

```js
import type { PdxCaptchaExposed } from '@pdxui/ui/captcha';
import type { CaptchaContext, CaptchaProvider, CaptchaState } from '@pdxui/core';
let status = $signal<CaptchaState>('idle');
let field = $signal<PdxCaptchaExposed | null>(null);
let result = $signal('');
let rejectNext = true;
let current: CaptchaContext | null = null;
const provider: CaptchaProvider = {
  label: 'Run local check',
  mount(container, context) {
    current = context;
    result = '';
    return () => { current = null; };
  },
};
function issue() { current?.complete('local-proof', 60000); }
function simulateFailure() { current?.fail(); }
function expire() { current?.expire(); }

function submit() {
  if (!field?.getResponse()) return;
  result = rejectNext ? 'Demo server rejected this response. Please retry.' : 'Demo server accepted the new response.';
  rejectNext = !rejectNext;
  field.reset();
}
```

**Keep a support draft without saving the proof** — The form model holds only the subject. Preview a successful email check and submit the draft. The subject stays editable, while each submission needs a new response.

```html
<pdx-form :form="draft" @pdx-submit="send()">
  <pdx-form-field label="Subject" :field="draft.subject" required>
    <pdx-input name="subject" ::value="draft.subject"></pdx-input>
  </pdx-form-field>
  <pdx-captcha :alternative="email" :ref="verification" ::state="status"></pdx-captcha>
  <div class="actions">
    <button type="submit" class="pdx-primary" :disabled="status !== 'ready'">Send to support</button>
  </div>
  <output>{{ receipt }}</output>
</pdx-form>
```

```js
import type { PdxCaptchaExposed } from '@pdxui/ui/captcha';
import type { CaptchaProvider, CaptchaState } from '@pdxui/core';
@form draft: {
  subject: string { required }
}
let receipt = $signal('');
let verification = $signal<PdxCaptchaExposed | null>(null);
let status = $signal<CaptchaState>('idle');
const email: CaptchaProvider = {
  label: 'Preview email link',
  mount(container, context) { context.complete('local-support', 60000); },
};

function send() {
  const proof = verification?.getResponse();
  if (!proof) return;
  // Send proof alongside draft.getValues() and verify it on the server in a real app.
  receipt = 'Demo ticket received · ' + draft.getValues().subject;
  verification.reset();
}
```

