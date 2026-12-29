### `<pdx-speech-button>`

Dictate into a selection, review a draft or add voice to a chat while keeping keyboard input available.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `for` | `for` | string | `''` | Id of an input, textarea, pdx-input, pdx-textarea or pdx-chat. Omit for event-only use. |
| `language` | `language` | string | `''` | BCP 47 language tag. Leave empty for the browser default. |
| `continuous` | `continuous` | boolean | `false` | Listen across pauses where supported. |
| `disabled` | `disabled` | boolean | `false` | Disables interaction and dims the control. |
| `compact` | `compact` | boolean | `false` | Hide the visible button label, keeping its accessible name. |
| `label` | `label` | string | `''` | Visible label text. |
| `provider` | — | import('@pdxui/core').DictationProvider \| null | `null` | Optional app-owned recognizer instead of the browser engine. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `cancel()` | Discard dictation and stop listening without editing the field. |

**Events:** `pdx-speech-error` → `detail: { code: string }` — Fired on `pdx-speech-error`.; `pdx-transcript` → `detail: { text: string }` — Cancel to handle the text in the app instead of inserting it.

**Renders:** roles `status`

**Parts:** `[data-part="trigger"]` — Microphone or finish button.; `[data-part="discard"]` — Discards the current recording.; `[data-part="status"]` — Announcements, including denial and recovery.; `[data-part="preview"]` — Confirmed and tentative speech before insertion.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Correct a room number** — Select 201, then choose Dictate and Finish. The sample replaces only those digits with 305. Escape discards the preview. Typing during dictation protects your changes.

```html
<div class="demo-row">
  <pdx-input id="speech-room" aria-label="Room number" value="Room 201"></pdx-input>
  <pdx-speech-button for="speech-room" :provider="sample"></pdx-speech-button>
</div>
```

```js
import { sampleSpeech } from './sample.pdx';

const sample = sampleSpeech('', '30', '305');
```

**Leave a handover note** — Try the sample with Dictate, then Finish. To use your microphone instead, enable browser recognition and press Dictate. Your browser may send audio to its speech service. You can always type.

```html
<pdx-switch label="Use browser recognition" ::checked="nativeMode"></pdx-switch>
<pdx-textarea id="speech-note" aria-label="Handover note" :rows="3" :maxlength="140" show-count placeholder="Add instructions for the next shift"></pdx-textarea>
<div class="demo-row">
  <pdx-speech-button for="speech-note" language="en-GB" continuous :provider="nativeMode ? null : sample"></pdx-speech-button>
</div>
```

```js
import { sampleSpeech } from './sample.pdx';

let nativeMode = $signal(false);
const sample = sampleSpeech('Leave the key ', 'at reception', 'Leave the key at reception.');
```

**Review before sending** — Choose the microphone and finish the sample reply. Edit the draft or send it when ready. Cancelling leaves the conversation untouched.

```html
<pdx-chat id="speech-desk" label="Front desk" :messages="history" :height="170">
  @snippet actions() {
    <pdx-speech-button for="speech-desk" compact :provider="sample"></pdx-speech-button>
  }
</pdx-chat>
```

```js
import { sampleSpeech } from './sample.pdx';
import type { ChatMessage } from '@pdxui/ui/chat/session';

const history: ChatMessage[] = [
  { id: 'check-in', author: 'Mina', role: 'agent', text: 'When should we expect you?' },
];
const sample = sampleSpeech('I will arrive ', 'at noon', 'I will arrive at noon.');
```

