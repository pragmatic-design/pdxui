---
title: Identity & Permissions
description: "Who the user is, what they're allowed to do, and how a route and a button find out."
order: 17
---

# Identity & Permissions

Two halves of the same job. **Identity** is who is signed in and what proves it; **permissions** are
what that person may do. PDX ships a piece for each, and one line joins them:

```
login → setTokens() → user → setPermissions(from that user) → hasPermission / @guard → expiry → clear()
```

## Who the user is: `createAuthStore`

The store owns the tokens, the decoded user and the reactive `isAuthenticated` flag. It deliberately
does **not** own your login flow — you run OIDC, or a password POST, or whatever your backend wants,
and hand it the tokens:

```ts
import { createAuthStore } from '@pdxui/core';

export const auth = createAuthStore<{ sub: string; name: string; roles: string[] }>({
  storageKey: 'app.auth',                 // persists across reloads; omit to stay in memory
  decodeUser: (claims) => ({
    sub: claims.sub as string,
    name: claims.name as string,
    roles: (claims.realm_access as { roles: string[] })?.roles ?? [],
  }),
});

// after your own login call returns
auth.setTokens({ access, refresh });
```

`decodeUser` maps the **JWT claims** — the store decodes the access token itself — into your own user
shape. Without it you get the raw claims.

| | |
| --- | --- |
| `auth.user()` | the decoded user, or `null` |
| `auth.isAuthenticated()` | reactive: a non-expired access token is present |
| `auth.getToken()` | the raw access token, or `null` |
| `auth.getRefreshToken()` | the refresh token `setTokens` stored, or `null` |
| `auth.authFetch(url, init?)` | `fetch` with `Authorization: Bearer …` attached |
| `auth.clear()` | sign out |

Four things worth knowing before you build on it:

- **`storageKey` is a trade, not a default.** With it the session survives a reload; the tokens sit in
  `localStorage`, with the XSS exposure that implies. Without it, every refresh is a new login.
  Without a storage API, as during static rendering, tokens stay in memory.
  If a storage write fails, `setTokens` throws and keeps the previous session. A failed
  `clear()` signs out in memory and throws. The previous session can return on reload.
  To continue in memory on storage errors, supply `onStorageError(error, operation)`.
  Handle `'read'`, `'set'` and `'clear'` explicitly. Warn the user if sign-out could not
  remove the saved session.
- **`authFetch` only sends the token to trusted origins** — the same origin, plus anything you list in
  `allowedOrigins`. A bearer token appended to a URL that came from data is how a credential ends up
  on someone else's server, so this one is not configurable away by accident.
- **Expiry flips by itself.** A timer armed on the token's `exp` makes `isAuthenticated` go false when
  it lapses, rather than waiting for the next read to notice.
- **Refreshing is yours.** The store *keeps* the refresh token and hands it over with
  `getRefreshToken()`; it never spends it. When a request answers 401, or `isAuthenticated` goes
  false, call your token endpoint with it and `setTokens()` again.

```ts
import { refreshAuthSession } from '@pdxui/core';

const refreshSession = () => refreshAuthSession(auth, async refresh => {
  const res = await fetch('/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
  });
  const reply = await res.json();
  if (reply.error === 'invalid_grant') return null;
  if (!res.ok || !reply.access_token) throw new Error('Refresh failed');
  return { access: reply.access_token, refresh: reply.refresh_token };
});

let res = await auth.authFetch('/api/orders');
if (res.status === 401 && await refreshSession()) res = await auth.authFetch('/api/orders');
```

Concurrent calls share one exchange on the same store. An omitted refresh token keeps the
old one. Return `null` to clear the session after a definitive refusal. A network failure
rejects the promise and leaves the session available for retry. A reply received after
`clear()` or another `setTokens()` cannot overwrite the new session.

For requests, join it to the HTTP client once at startup, instead of reading storage by hand:

```ts
configureClient({
  baseUrl: '/api',
  middleware: [authMiddleware({ getToken: () => auth.getToken() })],
});
```

## Tell PDX who can do what

Call `setPermissions` once at startup with either a flat list of granted permissions, or a function
that decides per key:

```ts
import { setPermissions } from '@pdxui/core';

// Simplest: a static allow-list
setPermissions(['users.read', 'users.write', 'billing.read']);
```

To drive it from the signed-in user, re-run it whenever that user changes — the two are not wired
together for you, and this `effect` is the wire:

```ts
import { effect, setPermissions } from '@pdxui/core';

effect(() => {
  const user = auth.user();
  if (!user || !auth.isAuthenticated()) { setPermissions([]); return; }
  setPermissions((key) => user.roles.includes('admin') || user.roles.includes(key));
});
```

Calling `setPermissions` again — on login, on logout, on token refresh — re-runs every active check,
and the UI follows.

## Isolate server requests

Create the permission scope inside the request handler and pass it to the view by prop or
context. The global functions above share a single application scope. A server rendering
multiple users must keep those grants separate.

```ts
import { createPermissions } from '@pdxui/core';

export function requestView(grants: string[], previewEnabled: boolean) {
  const scope = createPermissions(grants);
  const canEdit = scope.hasPermission('users.write');
  return { scope, showEditor: () => previewEnabled && canEdit() };
}
```

Use `scope.setPermissions([])` on revocation. A product flag controls rollout. It cannot
grant an operation. Check the current grant again when the action runs and enforce the
operation on the server. With Pragmatic, pass this scope as the second argument to
`auth.syncPermissions(store, scope)` and stop the subscription when the view is disposed.

### When a shared device changes hands

[Try the publishing desk](/infra/access). Open Ada’s draft, ask to publish it and switch
to Ben before confirming. The second account starts with an empty desk. Expire the
session and renew both views. The exchange counter increases once for two callers.
All accounts, exchanges and refusals in this example are simulated.

Give the signed-in workspace its own cache and permission scope. Scope them to one
request on the server. On account change, stop active queries and subscriptions, discard
pending confirmations and clear the old cache before mounting the next workspace.
A late response from a previous user must never populate the new cache. A routine
renewal for the same account can keep the workspace.

A release decision and a permission answer different questions.

- If this edition never includes a report, put its dynamic import behind a build
  constant. With Vite, `if (import.meta.env.VITE_REPORTS === 'true')` lets the build
  remove the import when the flag is off.
- For a gradual rollout, read the account’s flag at runtime. Start with the same
  value on the server and during hydration. The code can still be downloaded.
- Check the current grant again on confirmation. When the server refuses the
  publication, keep the draft and show the refusal.

Keep challenges such as CAPTCHA in an optional adapter on the form that needs them.
Load the provider only on demand. Provide an accessible alternative, show a retry after
expiry and have the receiving endpoint verify the response before it applies the write.
The framework does not select or bundle a provider.

## Add verification to a public form

Use [CAPTCHA](/components/pdx-captcha) when the receiving service requires a
short-lived proof before accepting a write. The form controls cancellation,
expiry and retry. A provider adapter loads its widget on the first click and
returns a cleanup function. The browser never decides whether a proof is valid.

Try a **local simulation** first. On submission inspect FormData in your
handler, then discard the response. This sample makes no request and provides
no protection.

```pdx
<template>
  <form @submit.prevent="preview($event)">
    <pdx-captcha name="proof" :provider="demo"></pdx-captcha>
    <button type="submit">Preview submission</button>
    <output>{{ receipt }}</output>
  </form>
</template>
<script>
import type { CaptchaProvider } from '@pdxui/core';
let receipt = $signal('');
const demo: CaptchaProvider = {
  label: 'Simulate verification',
  mount(container, context) {
    context.complete('local-demo', 60000);
  },
};
function preview(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement;
  const data = new FormData(form);
  if (data.has('proof')) receipt = 'One demo response collected';
  form.reset();
}
</script>
```

The field is required by default. Its name defaults to `captcha`. Only the
response goes into FormData. The `state-change` event carries
`detail.value` with `idle`, `pending`, `ready`, `expired` or `failed`. For
`pdx-form`, keep this transient proof out of the draft. Bind `::state` to
control the submit button, read `getResponse()` in the submit handler and stop
if it returns null. Send the response alongside the form values. Call the
field's `reset()` in a finally block after each attempt, including a network
failure. Keep the person's work intact.

Offer an accessible method through `:alternative`, for example an email link
confirmed by your backend. It uses the same adapter contract. Check that method
independently on the server and bind the proof to the intended request. If one
provider fails, the other stays available. A missing provider grants nothing.
For a custom UI, use `createCaptcha()` from `@pdxui/core`, call
`start(container, provider)` on a user action and read `state()` and
`getResponse()`. Call `dispose()` when using it outside a component scope.

### A Turnstile adapter

Replace the simulation with `turnstileProvider(publicSiteKey)`. This example
uses [explicit rendering](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/)
and turns off the [automatic hidden field](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/)
so the form has only one proof. Use your own loader if the page already
manages this script. Only the public site key belongs in the browser.

```js
// turnstile.client.js
let loading;
function loadWidget() {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else script.onerror();
    };
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error('Verification unavailable'));
    };
    document.head.append(script);
  });
  return loading;
}

export function turnstileProvider(sitekey, load = loadWidget) {
  return {
    label: 'Verify with Cloudflare Turnstile',
    async mount(container, context) {
      const sdk = await load();
      if (context.signal.aborted) return;
      const id = sdk.render(container, {
        sitekey, action: 'support', 'response-field': false,
        retry: 'never', 'refresh-expired': 'never', 'refresh-timeout': 'never',
        callback: token => context.complete(token, 290000),
        'expired-callback': context.expire,
        'timeout-callback': context.expire,
        'error-callback': () => { context.fail(); return true; },
      });
      if (id == null) return context.fail();
      return () => sdk.remove(id);
    },
  };
}
```

### Verify before writing

In the server endpoint, pass the submitted FormData, the server's secret and
the expected hostname from trusted configuration to `verifySupport`. Continue
only on `true`. This endpoint accepts only the Turnstile path. Follow
[Cloudflare's verification contract](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
Responses are single-use and expire after five minutes. The adapter stops
offering them ten seconds earlier to leave time for submission. A client
timer is only a hint. Never log the secret or response.

```js
// verify-support.server.js
export async function verifySupport(form, secret, hostname) {
  const fields = form.getAll('proof');
  const response = fields[0];
  if (!secret || !hostname || fields.length !== 1 || typeof response !== 'string'
      || !response.trim() || response.length > 2048) return false;
  try {
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret, response }),
    });
    if (!result.ok) return false;
    const verdict = await result.json();
    return verdict.success === true && verdict.hostname === hostname && verdict.action === 'support';
  } catch {
    // Refuse the write if the provider is unreachable or its result cannot be read.
    return false;
  }
}
```

## Gate UI: `requirePermission` and `hasPermission`

`hasPermission(key)` returns a **reactive signal** you can read anywhere:

```pdx
<template>
  @if (canEdit()) {
    <pdx-button @click="save">Save</pdx-button>
  }
</template>
<script>
import { hasPermission } from '@pdxui/core';
const canEdit = hasPermission('users.write');
function save() { console.log('Save requested'); }
</script>
```

`requirePermission(key, then, else?)` renders one subtree or the other — handy in the template via
the compiler, or directly in render code:

```ts
import { requirePermission, html } from '@pdxui/core';

requirePermission('billing.read',
  () => html`<app-invoice-list />`,
  () => html`<p class="muted">You don't have access to billing.</p>`,
);
```

## Gate routes: `@guard`

A page can declare the permission it needs, and the router checks it before activating the route:

```pdx
@page '/admin/users';
@guard 'users.read';
```

If the check fails the route isn't entered (configure where it redirects in your router setup).
A later `setPermissions()` asks the guards of the page on screen again: a revoked page gives way to
the refusal, and a 403 to the page once the permission is granted.

**Who answers the check.** `<pdx-router-outlet>` registers the bridge to `hasPermission` when it
mounts, so an app that renders the outlet needs no wiring. An app that drives `createRouter()`
itself must call `registerGuardChecker()`, or every guarded route is **denied**: a guard nobody can
evaluate fails closed, never open, and the router warns once naming what to call.

## What survives a reload

The tokens, if you gave the store a `storageKey` — nothing else. On the next load the store reads
them back, decodes the user from the access token again, and arms the expiry timer. **Permissions do
not come back with them**: `setPermissions` is in-memory app state, so the `effect` above has to run
on startup as well, which it does by virtue of being an effect over `auth.user()`.

If the stored token is already past its `exp`, `isAuthenticated` is false from the first read and
`user()` is still the decoded one — check the flag, not the user, before deciding someone is signed
in.

## Gotchas

- **Checks are reactive, not snapshots.** Read `hasPermission(x)()` inside a template/effect and it
  re-evaluates when permissions change. Don't cache the boolean in a plain variable.
- **`setPermissions` is global.** It's app-wide state, not per-component — call it once (and again on
  auth changes), not inside every component.
- Permissions are a **UI affordance**, not security. Always enforce on the server too; the client
  check just decides what to render.
