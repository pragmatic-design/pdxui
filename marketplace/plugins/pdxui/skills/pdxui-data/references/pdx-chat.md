### `<pdx-chat>`

Send messages, follow a long conversation and review optional streaming replies before taking action.

**Takes a DataSource:** bind one to `:source`.

Use `::messages` for local turns with unique `id`, plain `text` and a `role` of `user`, `agent`, `assistant` or `system`. Set `author` to replace the role label. Bind `::draft` to keep unsent text. Cancel `pdx-send` synchronously to keep an invalid draft. The text is in `event.detail.text`. A `:source` takes precedence over the array. Only loaded messages appear. Handle writes in the app and preserve IDs when prepending a page.

For optional streaming, use `createChat` from `@pdxui/ui/chat/session` with an async generator or `assistantStream` from `@pdxui/core`. Bind `:session` to the result. The session owns the new turns after the supplied history. Avoid copying those turns into the history again. Keep one session per conversation. `stop()` keeps the partial answer. `retry()` replaces the answer to the same question. The last detached view stops pending work.

Use `@snippet bubble(entry)` to replace a message, `tools()` for header controls and `actions()` for composer controls. Render proposed actions in `proposal(value)` only after a complete reply. Call `session.confirm(allowed, run)` or `session.dismiss()`. Validate the payload, check current permission and authorize writes again on the server. Keep credentials server-side.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `source` | — | import('@pdxui/core').DataSource<ChatMessage> \| null | `null` | Loaded history takes precedence over messages. The application handles writes on pdx-send. |
| `session` | — | ChatSession \| null | `null` | Optional live turns after the loaded history, owned by createChat. |
| `label` | `label` | string | `''` | Visible label text. |
| `placeholder` | `placeholder` | string | `''` | Placeholder text shown while empty. |
| `height` | `height` | number | `320` |  |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `suggestions` | — | string[] | `[]` |  |
| `messages` | — | ChatMessage[] | `[]` | Local history. Each message needs a unique id. |
| `draft` | `draft` | string | `''` |  |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `send(value?)` | Submit the draft, or send a suggestion without overwriting the draft. |
| `stop()` | Interrupt the current reply, preserving its visible text. |
| `retry()` | Replace the last assistant reply without duplicating its prompt. |
| `jump()` | Return to the latest message and resume following new replies. |
| `focusInput()` | Focus the draft without moving the surrounding page. |

**Events:** `draft-change` → `detail: { value: string }` — Fired when the component writes `draft`. Does not bubble.; `messages-change` → `detail: { value: ChatMessage[] }` — Fired when the component writes `messages`. Does not bubble.; `pdx-send` → `detail: { text: string }` — Cancel to keep the draft. A source is read-only here, so handle its writes in this event.

**Renders:** roles `alert` · `group` · `list` · `listitem` · `log` · `presentation` · `region` · `status`

**Slot:** `tools`; `actions`; `bubble`; `proposal`

**Parts:** `[data-part="header"]` — Title and application tools.; `[data-part="history"]` — Scrollable message list.; `[data-part="message"]` — One message in the current window.; `[data-part="empty"]` — First-use prompt.; `[data-part="status"]` — Response state and controls.; `[data-part="suggestions"]` — Suggested messages.; `[data-part="composer"]` — Draft and send controls.

**Shapes:** `ChatSession { messages: ReadonlySignal<ChatMessage[]>; state: ReadonlySignal<ChatState>; canSend: ReadonlySignal<boolean>; text: ReadonlySignal<string>; error: ReadonlySignal<Error | null> }`


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Message the front desk** — Press Enter to send, Shift+Enter for another line. A suggested reply leaves your draft in place. Messages stay in this example.

```html
<pdx-chat label="Casa Alba" ::messages="messages" :suggestions="questions" placeholder="Ask the front desk" :height="310">
  @snippet tools() {
    <pdx-button variant="outline" size="sm" @click="reply()">Simulate a reply</pdx-button>
  }
</pdx-chat>
```

```js
import type { ChatMessage } from '@pdxui/ui/chat/session';

const questions = ['Can I arrive early?', 'Is breakfast included?'];
let messages = $signal<ChatMessage[]>([
  { id: 1, role: 'agent', author: 'Mina · Front desk', text: 'Welcome, Alex! We’ll have your room ready by 3 pm on Friday.' },
  { id: 2, role: 'user', text: 'Thank you. I’m taking the morning train.' },
  { id: 3, role: 'agent', author: 'Mina · Front desk', text: 'We can store your bags from 9 am.' },
]);
function reply() {
  let request = '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const item = messages[i];
    if (item.role === 'user') { request = item.text; break; }
  }
  const answer = request === questions[0] ? 'Yes. I can check for a room from 2 pm.' :
    request === questions[1] ? 'Yes, breakfast is served on the terrace from 8 to 10.' :
    'Thanks for letting us know. I’ve added a note to your booking.';
  messages = [...messages, { id: messages.length + 1, role: 'agent', author: 'Mina · Front desk', text: answer }];
}
```

**Review a booking change** — Ask about arrival time. This local assistant pauses after the first part of its reply. Finish the reply or drop the connection and try again. A new time needs your approval.

```html
<pdx-chat label="Booking assistant" :session="chat" :suggestions="prompts" :height="220">
  @snippet tools() {
    <pdx-badge :value="confirmed ? 'Confirmed for 2 pm' : 'Arrival at 3 pm'" />
  }
  @snippet proposal(offer) {
    <div class="demo-row decision">
      <pdx-button size="sm" @click="approve()">Confirm 2 pm</pdx-button>
      <pdx-button size="sm" variant="outline" @click="chat.dismiss()">Keep 3 pm</pdx-button>
    </div>
  }
</pdx-chat>
@if (chat.state() === 'pending') {
  <div class="demo-row">
    <pdx-button size="sm" @click="packet(true)">Finish reply</pdx-button>
    <pdx-button size="sm" variant="outline" @click="packet(false)">Drop connection</pdx-button>
  </div>
}
```

```js
import { createChat } from '@pdxui/ui/chat/session';

const prompts = ['Move my booking', 'When can I check in?'];
let confirmed = $signal(false);
let release: (ok: boolean) => void;
function packet(ok: boolean) { release(ok); }

const chat = createChat(async function* (prompt, signal) {
  yield 'I found your Friday booking at Casa Alba.';
  await new Promise<void>((resolve, reject) => {
    function abort() { reject(signal.reason); }
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    release = ok => {
      signal.removeEventListener('abort', abort);
      if (ok) resolve();
      else reject(new Error('Connection interrupted'));
    };
  });
  if (!confirmed && /move|early|earlier/i.test(prompt)) {
    yield ' A room is free from 2 pm. Would you like the earlier check-in?';
    yield { proposal: { hour: 14 } };
  } else {
    yield confirmed ? ' Your room will be ready at 2 pm.' : ' Your room will be ready at 3 pm.';
  }
});
function approve() {
  chat.confirm(offer => offer.hour === 14 && !confirmed, () => { confirmed = true; });
}
```

**Read a long dispatch log** — Load a busy shift, scroll back and receive a new message. Your paragraph stays in view. Choose Latest messages to follow the conversation again.

```html
<div class="demo-row">
  <pdx-button size="sm" @click="load()">Load 10,000 messages</pdx-button>
  <pdx-button size="sm" variant="outline" :disabled="oldest <= 1" @click="earlier()">Load previous 50</pdx-button>
  <pdx-button size="sm" variant="outline" @click="append()">Receive message</pdx-button>
</div>
<pdx-chat label="Rail operations" :source="source" :height="290" @pdx-send="append($event.detail.text)">
  @snippet tools() {
    <output>{{ source.total() }} messages</output>
  }
  @snippet bubble(entry) {
    <div class="update">
      <strong>{{ entry.role === 'user' ? 'You' : 'Dispatcher' }}</strong>
      <span dir="auto">{{ entry.text }}</span>
    </div>
  }
</pdx-chat>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
import type { ChatMessage } from '@pdxui/ui/chat/session';

function dispatch(id: number): ChatMessage {
  const details = id % 4 === 0 ? 'The next train will use platform 3. Please meet passengers by the station clock and direct them to the new departure gate.' : 'Platform check complete.';
  return { id, role: 'agent', text: 'Dispatch ' + id + ' · ' + details };
}
const first = 10001;
let oldest = $signal(first);
let records = Array.from({ length: 10 }, (_, i) => dispatch(first + i));
const source = createDataSource<ChatMessage>({
  pageSize: 0,
  transport: { read: async () => ({ data: records, total: records.length }) },
});
function load() {
  oldest = first;
  records = Array.from({ length: 10000 }, (_, i) => dispatch(first + i));
  void source.refresh();
}
function earlier() {
  const start = Math.max(1, oldest - 50);
  if (start === oldest) return;
  records = [...Array.from({ length: oldest - start }, (_, i) => dispatch(start + i)), ...records];
  oldest = start;
  void source.refresh();
}
function append(message?: string) {
  const id = Number(records[records.length - 1].id) + 1;
  const entry: ChatMessage = message ? { id, role: 'user', text: message } : dispatch(id);
  records = [...records, entry];
  source.applyServerChange({ type: 'created', item: entry });
}
onDestroy(() => source.dispose());
```

