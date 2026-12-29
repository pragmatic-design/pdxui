### `<pdx-share>`

Share a public link through a device, the clipboard, email or social networks.

Give `pdx-share` an explicit absolute public HTTP(S) permalink in `url`.
Query and fragment are removed. Check the path, subject and text for private data.
The default actions are native, copy and email. Bind an ordered array such as
`:channels="['copy', 'linkedin', 'whatsapp']"`. Other link choices are facebook, x, telegram,
bluesky, mastodon, threads, reddit, pinterest, tumblr, line and hackernews.
For a sticky rail, wrap the article in the component and set placement to
`start` or `end`. Narrow containers stack the actions above the article.
The operating system chooses the destinations offered by `native`. Use `icon-only` for compact actions and `label` for the group.
Handle `@pdx-share` via `detail.channel` and `detail.result`, and `@pdx-error`
for a failed action. Cancellation never copies. A handoff does not prove publication.
Copy `social-links` for public HTTPS profile links. Use `login-sso` with
`providers-only` for identity choices and route `@pdx-sso` to the app's sign-in
flow. Use `shareHref` from `@pdxui/core` for a single composer link.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `url` | `url` | string | `''` | The absolute public HTTP(S) permalink. Fragments and unlisted query keys are removed. |
| `publicQuery` | — | string[] | `[]` | Public query keys identifying the article, e.g. ['p']. Other parameters remain private. |
| `subject` | `subject` | string | `''` | Article title or email subject. |
| `text` | `text` | string | `''` | Short public excerpt for channels that accept a message. |
| `channels` | — | import('@pdxui/core').ShareChannel[] | `['native', 'copy', 'email']` | Channels in display order. Pass an array with one entry for a single action. |
| `placement` | `placement` | 'inline' \| 'start' \| 'end' | `'inline'` | Put the actions beside the slotted article on wide layouts. |
| `label` | `label` | string | `''` | Accessible name of the group. |
| `iconOnly` | `icononly` | boolean | `false` | Keep accessible names while hiding the visible labels. |
| `variant` | `variant` | 'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'link' | `'outline'` | Visual variant. |
| `size` | `size` | 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' | `'md'` | Size of the control (e.g. sm, md, lg). |

**Events:** `pdx-error` → `detail: { channel: import('@pdxui/core').ShareAction; error: Error }` — A browser action failed. A read-only address is offered for manual copying.; `pdx-share` → `detail: { channel: import('@pdxui/core').ShareChannel; result: import('@pdxui/core').ShareResult | 'link' }` — A link was activated or a browser action finished. A link does not confirm publication.

**Renders:** roles `group`

**Parts:** `[data-part="root"]` — The element reached as `[data-part="root"]`.; `[data-part="action"]` — The element reached as `[data-part="action"]`.; `[data-part="icon"]` — The element reached as `[data-part="icon"]`.; `[data-part="label"]` — The element reached as `[data-part="label"]`.; `[data-part="address"]` — The element reached as `[data-part="address"]`.; `[data-part="status"]` — The element reached as `[data-part="status"]`.; `[data-part="content"]` — The element reached as `[data-part="content"]`.

**Tokens:** `--pdx-share-max-height`; `--pdx-share-offset`. Set one at `:root`, on a subtree, or on the element itself.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**Send a story** — Try Share to open the device menu. If it’s unavailable, select the address or choose Copy link. Cancelling leaves your clipboard alone.

```html
<article>
  <img src="/demo-images/ocean.svg" alt="" />
  <div>
    <span class="pdx-txt-small pdx-ink-muted">Coast journal · No. 08</span>
    <h3 class="pdx-txt-title">Salt &amp; light</h3>
    <p>Walking the headland before the first ferry.</p>
    <pdx-share url="https://example.org/journal/coast" :subject="'Salt & light'" text="Walking the headland before the first ferry."></pdx-share>
  </div>
</article>
```

**Keep sharing beside a story** — Scroll the article. Its share buttons stay at the edge until the story ends. A narrow column moves them above the text.

```html
<div class="sides" role="group" aria-label="Share position">
  @for (sides as side; track side) {
    <button type="button" class="pdx-outline" :aria-pressed="String(placement === side)" @click="placement = side">{{ side }}</button>
  }
</div>
<div class="reader" tabindex="0" role="region" aria-label="Field notes">
  <pdx-share :placement="placement" icon-only url="https://example.org/journal/coast"
             :subject="'Salt & light'" :channels="['native', 'telegram', 'bluesky', 'threads', 'pinterest', 'copy']">
    <article>
      <span class="pdx-txt-small pdx-ink-muted">COAST JOURNAL / FIELD NOTES</span>
      <h3 class="pdx-txt-title">Before the first ferry</h3>
      <p>At six the harbour is quiet enough to hear the ropes rub against the masts. We take the path behind the boatyard and follow the white markers uphill.</p>
      <img src="/demo-images/ocean.svg" alt="The coastline seen from the headland" />
      <h4 class="pdx-txt-heading">The cliff path</h4>
      <p>Beyond the lighthouse the path turns inland. The bakery opens at seven. From the stone steps opposite you can see both the village and the little cove below it.</p>
      <p>We arrive back at the pier as the ramp comes down. The first passengers are still carrying their coffee.</p>
    </article>
  </pdx-share>
</div>
<h3 class="pdx-txt-heading">Choose your destinations</h3>
<p class="pdx-txt-small pdx-ink-muted">Each link opens a draft for the reader to review. Share opens the device menu for other installed apps. No service is contacted until you choose it.</p>
<pdx-share label="All destinations" url="https://example.org/journal/coast" :subject="'Salt & light'"
           :channels="['whatsapp', 'facebook', 'linkedin', 'x', 'telegram', 'bluesky', 'mastodon', 'threads', 'reddit', 'pinterest', 'tumblr', 'line', 'hackernews', 'email', 'native', 'copy']"></pdx-share>
```

```js
const sides = ['start', 'end', 'inline'] as const;
let placement = $signal<'start' | 'end' | 'inline'>('start');
```

**Copy a product link** — Switch products and copy again. The address follows the selection and the previous confirmation clears.

```html
<div class="products">
  <button type="button" class="pdx-outline" :aria-pressed="product === 'mug' ? 'true' : 'false'" @click="product = 'mug'">Studio mug</button>
  <button type="button" class="pdx-outline" :aria-pressed="product === 'lamp' ? 'true' : 'false'" @click="product = 'lamp'">Desk lamp</button>
</div>
<div class="preview">
  <img :src="'/demo-images/' + product + '.svg'" alt="" />
  <div>
    <h3 class="pdx-txt-heading">{{ product === 'mug' ? 'Studio mug' : 'Desk lamp' }}</h3>
    <p class="pdx-ink-muted">{{ product === 'mug' ? 'Stoneware · €24' : 'Brushed brass · €85' }}</p>
    <pdx-share :url="'https://example.org/shop/' + product" :channels="['copy']" variant="primary"></pdx-share>
  </div>
</div>
```

```js
let product = $signal('mug');
```

**Share a story or follow the publisher** — Share opens a draft. Follow goes to a profile. Neither needs a social SDK.

```html
<footer>
  <div>
    <h3 class="pdx-txt-body">Share this story</h3>
    <pdx-share icon-only :channels="['whatsapp', 'linkedin', 'facebook', 'x']"
               url="https://example.org/journal/coast" :subject="'Salt & light'" label="Share this story"></pdx-share>
  </div>
  <div>
    <h3 class="pdx-txt-body">Follow the publisher</h3>
    <p class="pdx-txt-small pdx-ink-muted">These are example profile addresses. Replace them with your public accounts before publishing.</p>
    <app-social-links :profiles="profiles" label="Follow the publisher"></app-social-links>
  </div>
</footer>
<h3 class="pdx-txt-heading">Sign in with a provider</h3>
<p class="pdx-txt-small pdx-ink-muted">Interactive preview only. Choosing a button emits pdx-sso with the provider ID. No account is accessed and no session is created. In an app, handle that event by navigating to your own sign-in endpoint. Your server completes sign-in with the provider.</p>
@if (!showLogin) {
  <button type="button" class="pdx-outline" @click="showLogin = true">Show sign-in options</button>
}
@defer (when (showLogin)) {
  <app-login-sso providers-only @pdx-sso="provider = $event.detail.provider"></app-login-sso>
}
<output>{{ provider ? 'Selected provider · ' + provider : '' }}</output>
@if (provider) {
  <div class="pdx-txt-small">
    <p>Example request your app could start</p>
    <code>{{ 'GET /auth/' + encodeURIComponent(provider) + '/start' }}</code>
    <p>Waiting for a backend. You are still signed out.</p>
    <button type="button" class="pdx-ghost" @click="provider = ''">Clear choice</button>
  </div>
}
<p class="pdx-txt-small pdx-ink-muted">Copy the blocks with <code>npx pdx add social-links</code> and <code>npx pdx add login-sso</code>.</p>
```

```js
import type { SocialProfile } from '@pdxui/ui/share/profiles';
let showLogin = $signal(false);
let provider = $signal('');
const profiles: SocialProfile[] = [
  { network: 'instagram', url: 'https://www.instagram.com/example/', label: 'Follow on Instagram' },
  { network: 'youtube', url: 'https://www.youtube.com/@example', label: 'Follow on YouTube' },
  { network: 'tiktok', url: 'https://www.tiktok.com/@example', label: 'Follow on TikTok' },
  { network: 'github', url: 'https://github.com/example', label: 'Follow on GitHub' },
  { network: 'linkedin', url: 'https://www.linkedin.com/company/example/', label: 'Follow on LinkedIn' },
  { network: 'facebook', url: 'https://www.facebook.com/example', label: 'Follow on Facebook' },
  { network: 'x', url: 'https://x.com/example', label: 'Follow on X' },
  { network: 'whatsapp', url: 'https://whatsapp.com/channel/example', label: 'Follow on WhatsApp' },
  { network: 'telegram', url: 'https://t.me/example', label: 'Follow on Telegram' },
  { network: 'bluesky', url: 'https://bsky.app/profile/example.org', label: 'Follow on Bluesky' },
  { network: 'mastodon', url: 'https://mastodon.social/@example', label: 'Follow on Mastodon' },
  { network: 'threads', url: 'https://www.threads.com/@example', label: 'Follow on Threads' },
  { network: 'reddit', url: 'https://www.reddit.com/r/example/', label: 'Follow on Reddit' },
  { network: 'pinterest', url: 'https://www.pinterest.com/example/', label: 'Follow on Pinterest' },
  { network: 'tumblr', url: 'https://example.tumblr.com/', label: 'Follow on Tumblr' },
  { network: 'line', url: 'https://line.me/R/ti/p/@example', label: 'Follow on LINE' },
  { network: 'hackernews', url: 'https://news.ycombinator.com/user?id=example', label: 'Follow on Hacker News' },
];
```

