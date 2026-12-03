### `<pdx-provide>`

Provide context to a subtree.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `token` | — | Record<string, unknown> \| null | `null` | The context token the value is provided under (single value mode): `context<T>('name')`. |
| `value` | — | Record<string, unknown> \| null | `null` | Value to provide (for single value mode). Reactive if signal. |
| `values` | — | Record<string, unknown> \| null | `null` | Multiple values, a `Map` of token → value. Takes priority over token/value. |

**Provides:** the token in `:token`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Single Value** — Provide one value under a context token. Children inject it with `inject(Greeting, el)`.

```html
<div class="demo-box">
  <pdx-provide :token="Greeting" :value="greetingMsg">
    <div class="demo-child">
      Child sees greeting: <strong>{{ greetingMsg }}</strong>
    </div>
    <div class="demo-controls">
      <button class="pdx-outline" size="sm" @click="changeGreeting">Change Greeting</button>
    </div>
  </pdx-provide>
</div>
```

```js
import '@pdxui/ui/provide';
import { context } from '@pdxui/core';

const Greeting = context<string>('greeting');
let greetingMsg = $signal('Hello from provider!');

function changeGreeting() {
  greetingMsg = greetingMsg === 'Hello from provider!' ? 'Ciao dal provider!' : 'Hello from provider!';
}
```

**Multiple Values** — Pass a `Map` of token to value to `:values` to provide several at once.

```html
<div class="demo-box">
  <pdx-provide :values="multiValues">
    <div class="demo-child">
      theme: <strong>{{ config.theme }}</strong>,
      locale: <strong>{{ config.locale }}</strong>,
      debug: <strong>{{ String(config.debug) }}</strong>
    </div>
  </pdx-provide>
</div>
```

```js
import '@pdxui/ui/provide';
import { context } from '@pdxui/core';

const Theme = context<string>('theme');
const Locale = context<string>('locale');
const Debug = context<boolean>('debug');
const config = { theme: 'dark', locale: 'en', debug: false };
const multiValues = new Map<unknown, unknown>([[Theme, config.theme], [Locale, config.locale], [Debug, config.debug]]);
```

**Scoped Override** — Nested providers of one token shadow outer ones. The nearest ancestor wins — like CSS cascading.

```html
<div class="demo-box">
  <pdx-provide :token="Color" :value="'blue'">
    <div class="demo-child">
      Outer color: <strong style="color: blue">blue</strong>
    </div>
    <pdx-provide :token="Color" :value="'red'">
      <div class="demo-child">
        Inner override: <strong style="color: red">red</strong>
      </div>
    </pdx-provide>
    <div class="demo-child">
      Back to outer: <strong style="color: blue">blue</strong>
    </div>
  </pdx-provide>
</div>
```

```js
import '@pdxui/ui/provide';
import { context } from '@pdxui/core';

const Color = context<string>('color');
```

**Planned Patterns** — The Context Protocol infrastructure enables these future components:

```html
<div class="patterns-list">
  <div class="pattern-item">
    <strong>Auth Provider</strong>
    <p class="pdx-txt-small pdx-ink-muted">Wraps app, provides currentUser + permissions to all descendants.</p>
  </div>
  <div class="pattern-item">
    <strong>Form EditContext</strong>
    <p class="pdx-txt-small pdx-ink-muted">Blazor-style: form provides validation state, dirty tracking, errors to all fields.</p>
  </div>
  <div class="pattern-item">
    <strong>i18n Locale Override</strong>
    <p class="pdx-txt-small pdx-ink-muted">Override locale for a section without changing the global setting.</p>
  </div>
  <div class="pattern-item">
    <strong>Theme Section Override</strong>
    <p class="pdx-txt-small pdx-ink-muted">Apply a different theme to a subtree (e.g. dark sidebar in light app).</p>
  </div>
</div>
```

