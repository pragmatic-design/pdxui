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
