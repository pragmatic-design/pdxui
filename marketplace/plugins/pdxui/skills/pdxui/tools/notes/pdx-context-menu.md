For three to six short, flat actions, import `radialMenu` from
`@pdxui/ui/context-menu/radial` and bind `:layout="radialMenu"` on
`pdx-context-menu`. Omit the binding and import for the ordinary list.
Use the same `items` and `@pdx-select` for both. The menu falls back to the
list near an edge, at high zoom, with a custom item snippet or when commands
need separators, shortcuts or longer labels. Give the wrapped target a keyboard
focus stop. For a visible button bind its click to the menu's `show()` method.
