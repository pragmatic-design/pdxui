### `<pdx-error-boundary>`

Catch and recover from render errors.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `maxRetries` | `maxretries` | number | `3` | Maximum retries before permanent fallback. 0 = no retry. Default: 3. |
| `autoRetry` | `autoretry` | boolean | `false` | Auto-retry on error (no user action needed). Default: false. |
| `retryDelay` | `retrydelay` | number | `1000` | Delay between auto-retries in ms. Default: 1000. |
| `fallbackMessage` | `fallbackmessage` | string | `''` | The fallback's message. Empty: the error-boundary.message component string, «Something went wrong.». |

**Events:** `pdx-error` → `detail: { error: Error; retryCount: number }` — A child threw; the error, and how many retries have been made.

**Renders:** roles `alert`

**Provides:** `ErrorContext`

**States:** `:state(error)` — A child threw: the fallback shows. Cleared when Retry brings the children back.

**Parts:** `[data-part="fallback"]` — The fallback shown in place of the children (`role="alert"`).; `[data-part="message"]` — The fallback's message: `fallbackMessage`, or the component string.; `[data-part="detail"]` — The error's own message, under it.; `[data-part="retry"]` — The Retry button, while retries are left; the note that none are, after.

**Shapes:** `ErrorContext { error: Signal<Error | null>; retryCount: Signal<number>; canRetry: ReadonlySignal<boolean>; retry: () => void }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Render Error — @try / @catch** — When content throws during render, the catch block shows with the actual error message.

```html
<div class="demo-box">
  @try {
    <div class="demo-widget">{{ throwRenderError() }}</div>
  } @catch (err) {
    <div class="demo-error" role="alert">
      <div class="demo-error-icon">⚠</div>
      <div class="demo-error-msg">Widget failed to render</div>
      <div class="demo-error-detail">{{ err instanceof Error ? err.message : String(err) }}</div>
    </div>
  }
</div>
```

```js
function throwRenderError() {
  throw new Error('NullReferenceError: widget data source returned null — check API connection');
}
```

**Healthy Content — No Error** — When content renders successfully, the catch block is never shown.

```html
<div class="demo-box">
  @try {
    <div class="demo-widget">
      <p>Widget loaded successfully.</p>
      <p class="pdx-txt-small pdx-ink-muted">No error here — the catch block is invisible.</p>
    </div>
  } @catch (err) {
    <div class="demo-error" role="alert">
      <div class="demo-error-icon">⚠</div>
      <div class="demo-error-msg">{{ err instanceof Error ? err.message : String(err) }}</div>
    </div>
  }
</div>
```

**`<pdx-error-boundary>` — Component Wrapper** — Declarative error boundary with built-in fallback UI, retry button, max retries, and `pdx-error` event for logging. Provides `ErrorContext` to descendants.

```html
<div class="demo-controls demo-row">
  <button class="pdx-outline" size="sm" @click="breakWidget">Make it throw</button>
  <button class="pdx-outline" size="sm" @click="fixWidget">Fix the data source</button>
</div>
<div class="demo-box">
  <pdx-error-boundary fallback-message="Dashboard widget crashed." :max-retries="3" @pdx-error="onBoundaryError">
    <div class="demo-widget">
      <demo-flaky-widget></demo-flaky-widget>
      <p class="pdx-txt-small pdx-ink-muted">Wrapped in &lt;pdx-error-boundary&gt;. "Make it throw" breaks its data source: the fallback shows, with Retry. Retry while it is still broken counts toward <code>max-retries</code>; fix it first and Retry brings it back.</p>
    </div>
  </pdx-error-boundary>
</div>
<p class="pdx-txt-small pdx-ink-muted">Errors logged: {{ boundaryErrorCount }}</p>
```

```js
import { signal as rawSignal, computed as rawComputed, component, html as h } from '@pdxui/core';

let boundaryErrorCount = $signal(0);

// A child that throws on a signal change, as a real widget whose data source fails: the boundary
// catches what its children throw after the screen is up. The controls sit outside the
// boundary, since its fallback replaces what is inside it.
const widgetBroken = rawSignal(false);

const widgetStatus = rawComputed(() => {
  if (widgetBroken()) throw new Error('Dashboard data source returned HTTP 500');
  return 'Dashboard widget — healthy';
});
if (!customElements.get('demo-flaky-widget')) {
  component('demo-flaky-widget', { render: () => h`<p>${() => widgetStatus()}</p>` });
}

function breakWidget() { widgetBroken.set(true); }
function fixWidget() { widgetBroken.set(false); }
function onBoundaryError(e) { boundaryErrorCount++; }
```

**Network Fetch — Retry with Countdown** — Simulates a network request that fails. Click "Load Users" to start. Auto-retries up to 3 times with a live countdown, then succeeds or gives up.

```html
<div class="demo-box">
  @if (netState === 'idle') {
    <div class="demo-widget">
      <button class="pdx-outline" size="sm" @click="startNetworkDemo">Load Users</button>
    </div>
  }
  @if (netState === 'loading') {
    <div class="demo-widget state-loading" role="status">
      <div class="demo-spinner"></div>
      <span class="pdx-txt-small pdx-ink-muted">Fetching /api/users...</span>
    </div>
  }
  @if (netState === 'error') {
    <div class="demo-error" role="alert">
      <div class="demo-error-icon">🔌</div>
      <div class="demo-error-msg">Failed to load user data</div>
      <div class="demo-error-detail">{{ netError }}</div>
      @if (netRetry < 3) {
        <div class="demo-error-meta">Retry {{ netRetry }} of 3 — next attempt in {{ netCountdown }}s</div>
        <button class="pdx-danger retry-btn" size="sm" disabled>Retrying...</button>
      } @else {
        <div class="demo-error-meta">Failed after 3 attempts.</div>
        <button class="pdx-outline retry-btn" size="sm" @click="resetNetworkDemo">Start Over</button>
      }
    </div>
  }
  @if (netState === 'success') {
    <div class="demo-widget success-widget" role="status">
      <div class="pdx-txt-small" style="color: var(--pdx-color-success-ink); font-weight: 600">✓ Data loaded successfully</div>
      <div class="pdx-txt-small pdx-ink-muted">Loaded 3 users after {{ netRetry }} failed attempts.</div>
      <button class="pdx-outline" size="sm" style="margin-top: var(--pdx-space-xs)" @click="resetNetworkDemo">Reset</button>
    </div>
  }
</div>
```

```js
// ─── Network Fetch Simulation ───────────────────────────

let netState = $signal('idle');
let netError = $signal('');
let netRetry = $signal(0);
let netCountdown = $signal(0);

// Non-signal: timer IDs don't need reactivity
const timers = { id: 0 };

function startNetworkDemo() {
  netState = 'loading';
  netRetry = 0;
  simulateFetch();
}

function simulateFetch() {
  setTimeout(() => {
    netRetry = netRetry + 1;
    netError = 'NetworkError: fetch /api/users failed (ERR_CONNECTION_REFUSED)';
    netState = 'error';

    if (netRetry < 3) {
      startCountdown(3, () => {
        netState = 'loading';
        setTimeout(() => {
          if (netRetry >= 2) {
            netState = 'success';
          } else {
            simulateFetch();
          }
        }, 800);
      });
    }
  }, 1000);
}

function startCountdown(seconds, onDone) {
  netCountdown = seconds;
  timers.id = window.setInterval(() => {
    netCountdown = netCountdown - 1;
    if (netCountdown <= 0) {
      clearInterval(timers.id);
      onDone();
    }
  }, 1000);
}

function resetNetworkDemo() {
  clearInterval(timers.id);
  timers.id = 0;
  netState = 'idle';
  netError = '';
  netRetry = 0;
  netCountdown = 0;
}
```

**Async Action — Form Submit Error** — Simulates a form submission that fails server-side validation. The global error interceptor (`onGlobalError`) catches event handler errors.

```html
<div class="demo-box">
  @if (formState === 'idle') {
    <div class="demo-widget">
      <div class="pdx-txt-small"><strong>Email:</strong> not-an-email</div>
      <button class="pdx-outline" size="sm" @click="submitForm">Submit Form</button>
    </div>
  }
  @if (formState === 'submitting') {
    <div class="demo-widget state-loading">
      <div class="demo-spinner"></div>
      <span class="pdx-txt-small pdx-ink-muted">Submitting...</span>
    </div>
  }
  @if (formState === 'error') {
    <div class="demo-error demo-error-warning" role="alert">
      <div class="demo-error-icon">⚠</div>
      <div class="demo-error-msg">Form submission failed</div>
      <div class="demo-error-detail">{{ formError }}</div>
      <button class="pdx-outline retry-btn" size="sm" @click="resetForm">Fix and Retry</button>
    </div>
  }
  @if (formState === 'success') {
    <div class="demo-widget success-widget">
      <div class="pdx-txt-small" style="color: var(--pdx-color-success-ink); font-weight: 600">✓ Form submitted</div>
      <button class="pdx-outline" size="sm" style="margin-top: var(--pdx-space-xs)" @click="resetForm">Reset</button>
    </div>
  }
</div>
```

```js
// ─── Form Submit Simulation ─────────────────────────────

let formState = $signal('idle');
let formError = $signal('');
let formAttempts = $signal(0);

function submitForm() {
  formState = 'submitting';
  formAttempts = formAttempts + 1;
  setTimeout(() => {
    if (formAttempts < 2) {
      formError = 'ValidationError: "not-an-email" is not a valid email address';
      formState = 'error';
    } else {
      formState = 'success';
    }
  }, 800);
}

function resetForm() {
  formState = 'idle';
  formError = '';
}
```

**onGlobalError — App-wide Interceptor** — Catches all errors not handled by local boundaries. The log below shows errors intercepted globally.

```html
<div class="demo-box">
  <div class="demo-widget">
    <button class="pdx-outline" size="sm" @click="triggerGlobalError">Trigger Unhandled Error</button>
  </div>
  @if (globalErrors.length > 0) {
    <div class="error-log">
      <div class="pdx-txt-small" style="font-weight: 600; margin-bottom: var(--pdx-space-xs)">Global Error Log ({{ globalErrors.length }})</div>
      @for (globalErrors as entry; track entry.id) {
        <div class="log-entry">
          <span class="log-source">{{ entry.source }}</span>
          <span class="log-msg">{{ entry.message }}</span>
          <span class="log-time">{{ entry.time }}</span>
        </div>
      }
    </div>
  }
</div>
```

```js
// ─── Global Error Interceptor Demo ──────────────────────

import { onGlobalError } from '@pdxui/core';

let globalErrors = $signal([]);
let errorId = $signal(0);

onGlobalError(function handleGlobalError(error, context) {
  errorId = errorId + 1;
  globalErrors = globalErrors.slice().concat([{
    id: errorId,
    source: context.source,
    message: error.message,
    time: new Date().toLocaleTimeString(),
  }]);
  return true;
});

function triggerGlobalError() {
  throw new Error('Unhandled click: fetchUserProfile() returned 403 Forbidden');
}
```

**Scope and Limitations** — `@try/@catch` and `<pdx-error-boundary>` catch:

```html
<ul class="pdx-txt-small" style="margin: 0.5rem 0; padding-left: 1.5rem">
  <li><strong>Render errors</strong> — throw in contentFn()</li>
  <li><strong>Effect errors</strong> — throw in tracked effects</li>
  <li><strong>Event handler errors</strong> — @click, @input, etc. (compiler wraps with safeHandler, routes to nearest boundary)</li>
</ul>
<p class="pdx-txt-small pdx-ink-muted">
  <code>onGlobalError()</code> is the last-resort fallback and additionally catches:
</p>
<ul class="pdx-txt-small" style="margin: 0.5rem 0; padding-left: 1.5rem">
  <li><strong>Unhandled event errors</strong> — when no local boundary is active</li>
  <li><strong>Async rejections</strong> — unhandled Promise rejections</li>
  <li><strong>Uncaught exceptions</strong> — window.onerror fallback</li>
</ul>
```

**Context Protocol — ErrorContext** — Provides its state to all descendants under the `ErrorContext` token. Children can `@inject boundary from ErrorContext;` to read error state, retry count, and trigger retries.

```js
// In a child component (ErrorContext comes from '@pdxui/ui/error-boundary'):
@inject boundary from ErrorContext;

// boundary.error()      → Error | null
// boundary.retryCount() → number
// boundary.canRetry()   → boolean
// boundary.retry()      → trigger retry
```

