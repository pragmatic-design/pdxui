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
The app owns URLs it creates. Use `pdx-video-editor` for adjustable bounds.

To control a YouTube reference, import `youtubePlayer` from
`@pdxui/ui/video-player/providers`. After consent, create one adapter with
`youtubePlayer(id, startSeconds)` and bind it to `:provider` on
`<pdx-video-player>`. Use an eleven-character video ID. A local `file`
takes precedence over the provider, which takes precedence over `src`.

The first play, seek or `load()` mounts a privacy-enhanced embed and loads
the [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)
asynchronously. Keep the iframe visible. The player forwards play, pause,
seek, volume, mute and supported speeds. If the API is blocked, the iframe
retains its own controls. Unmount the player or clear the provider to
release it. To supply your own iframe without the API, use
`youtubeSource(id, startSeconds).url` from the same module after consent.
Sampling, trim preview, custom captions and export require a local file or
direct media URL. Availability depends on browser settings and the owner.
