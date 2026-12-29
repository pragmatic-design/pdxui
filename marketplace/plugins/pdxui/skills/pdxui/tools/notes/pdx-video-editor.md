Use for non-destructive trimming of a single finite recording. Bind
`::value` to `{ start, end }` in seconds or null for the full video.
Save the range with the asset ID. The editor owns handles, time inputs,
preview and undo history. Wait for `pdx-video-ready` before imperative edits.
Only add `:exporter` when the app can return a Blob. It receives
`({ source, start, end }, signal)`. Respect cancellation, handle
`pdx-clip-export` and `pdx-clip-error`, and never upload a local file
implicitly. A JSON edit list contains instructions, not encoded media.

Start with `value = null`. A click seeks without selecting anything. With
`filmstrip`, drag across the frames in either direction to create a selection.
Press I for the in point and O for the out point. Escape clears a committed
range and leaves the playhead in place. Undo restores the previous range.
Set `detached` to separate the editing tools from the player and bring back
the player's seek bar. Switching layouts keeps the same playback decoder.

Use `filmstrip` on Video Editor when a visual trim justifies a second
decoder. The timeline samples 16 frames once, then draws a subset to fit
the panel without stretching the image. Zoom follows the playhead. Drag the
selection to move it, Shift-drag to scrub and use the two handles or number
fields to adjust the ends. Arrow keys move the selected interval by 10 ms,
Shift+arrow by a second. Zoom ranges from 1× to 8×. Escape cancels a drag.
The sample strip is approximate. Seeking and the final cut depend on the
media format and the supplied encoder.

For several cuts from one recording, `createVideoSequence(duration, clips)`
from `@pdxui/ui/video-editor/sequence` records split, copy, cut, paste,
move, append and replace operations. Use `append(segment)` to add the
source selection and `replace(segment)` to update the selected cut.
Loading a different interval through `value` clears the editor's trim
history. The sequence has its own undo stack.

Call `load()` to prepare a source. After `pdx-video-ready`, use `seek(time)`
to position the playhead and `preview({ start, end })` to play a cut
without committing it. Follow `pdx-video-time` for the cursor. Advance to
the next cut on `pdx-clip-end`, as the preview promise resolves when
playback starts. Stop the sequence on error or when calling `pause()`.

A segment has start and end seconds and an
effect (original, mono or warm). Apply `videoFilters[effect]` through
`--pdx-video-filter` for preview. Before encoding call `exportPlan()`.
By default it rejects effects. Only pass additional effect names when
your encoder implements them. It returns edit instructions, not a video.
Save those instructions with the source identity to reopen the project.
