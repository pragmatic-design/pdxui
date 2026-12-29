Use `toolLabels` for localised captions alongside the icons. Keep `tools` short
for task-specific editors. The toolbar scrolls horizontally on narrow screens.

Select Annotate, then open Layers to pick a caption, lock an item
against canvas manipulation or hide it from preview and export. The final
item is on top. Use the order buttons to move it. Arrow keys move the
selected layer, Alt+arrows resize and brackets rotate. Enter edits text.
Use `palette` for colour presets, `fonts` for available font families
and `tools` to choose which commands to expose. Each layer supports
opacity from 0 to 1. Locking a layer leaves its pixels visible.

Keep the `edits` model as JSON next to the original source. Check a restored
record with `isImageEdits` before assigning it. Include durable sticker
sources and make the same fonts available on the rendering device.
Use `toBlob()` for a flattened image. Hiding an annotation preserves the
original data in the editable project. Use Redact and distribute only
the flattened output for sensitive material.
