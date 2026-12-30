Prefer `<pdx-video-player timeline ::selection="clip" :ranges="saved" />`
for reviewing a recording. Bind a direct `src` or `file`. The usual player
loads no trimming tools until you enable `timeline` and it knows the duration.
One playback element drives both views. The optional thumbnails use a temporary
decoder. Click or drag to seek. Choose **Select range** to mark one interval
by dragging, or use Mark in and Mark out. Escape cancels the tool or clears
the selection. Keep a list of `{ start, end }` in seconds in your app.
Append a copy of the selection and set it to null to return to seeking.
Choose Select range again for another interval. The saved marks remain.
Call `playClip(start, end)` after `pdx-video-ready` to preview one. These marks
do not modify the source. Keep a separate list per source.

For YouTube, use the transport controls without a thumbnail timeline. The
first play request delegates playback permission to the consented frame.
If playback is still blocked, use Play in the embedded player.

Use for a single playable asset. Use `pdx-file-preview` for general attachments.
Set `src` or bind `:file` to a local Blob. No media request occurs until
play, seek or `load()`. A poster is independent. Bind `:cues` to plain
`{ start, end, text }` entries in seconds to supply both native captions
and a clickable transcript. Wait for `pdx-video-ready` before calling
`playClip(start, end)`. Handle `pdx-clip-end` and `pdx-video-error`.
The app owns URLs it creates. Use the player timeline for clip selection. Choose the editor extension for editing workflows.

To control a YouTube reference, import `youtubePlayer` from
`@pdxui/ui/video-player/providers`. After consent, create one adapter with
`youtubePlayer(id, startSeconds)` and bind it to `:provider` on
`<pdx-video-player>`. Use an eleven-character video ID. A local `file`
takes precedence over the provider, which takes precedence over `src`.

Choose how much control the app needs after consent.

- **Iframe controls**. With no SDK on the page, `youtubePlayer(id, startSeconds)` embeds the
  player on first use and leaves controls to YouTube. It does not request the SDK.
  For an iframe even on a page with the SDK, use `youtubeSource(id, startSeconds).url`.
- **SDK already loaded**. The same adapter detects `window.YT.Player` and connects the
  external play, pause, seek and volume controls.
- **Explicit SDK loading**. Use `youtubePlayer(id, startSeconds, { loadSdk: true })`
  only if your policy allows the YouTube script to run in the app page. If it is blocked,
  the iframe retains its controls. Browser autoplay rules can still require a click inside it.

Keep the iframe visible. Clear the provider or unmount the player to release it.
Sampling, trim preview, custom captions and export require a local file or
direct media URL. Availability depends on browser settings and the owner.
