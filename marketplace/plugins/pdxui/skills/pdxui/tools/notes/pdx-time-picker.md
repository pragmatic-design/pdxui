**It is a field** the height of the text inputs at each `size`, so it lines up with them in a form row:
the segments, then a clock button that opens a popup with an arrow above and below each segment
(Alt+Down does the same from a segment, Escape closes it). `inline` draws the arrows beside the segments
instead, always shown, in a taller box — how `pdx-date-picker` shows its time in the calendar panel.

**The value** is `HH:mm` (`HH:mm:ss` with `show-seconds`) on the 24-hour clock, whatever the display
format. It is on the element after every change — `el.value` equals `value-change`'s `detail.value` — so a
form can bind it like any other input.

**`''` means empty**, as in the native `<input type="time">`: every segment shows `--`, a screen reader
hears the `time-picker.empty` string instead of a number, and `el.value` is `''`. The first arrow press,
typed digit or wheel step on a segment starts from `min` (if set) or 00:00. `el.clear()` returns to
empty and emits `value-change {value: ''}`. There is no `placeholder` prop: `--` is the empty display.

Typing fills a segment: two digits (or one that cannot start a larger number, like `3` for the hour)
move to the next segment.
