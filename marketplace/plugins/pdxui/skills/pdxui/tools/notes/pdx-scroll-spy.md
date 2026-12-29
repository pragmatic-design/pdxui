**Keep each reader together.** Put the navigation and its sections inside one
`pdx-scroll-spy`. The component discovers sections added under its host after
mount. For a separate navigation or article, provide a unique selector for
the external elements. Avoid matching sections owned by another reader.

```html
<pdx-scroll-spy :offset="0">
  <nav aria-label="Recipe"><a data-spy-link href="#serve">Serve</a></nav>
  <article id="serve" data-section="serve">Serve while warm.</article>
</pdx-scroll-spy>
```

Use a fragment matching the section id. A link without an address can use
`data-spy-target` instead. Read the active key from
`@section-change` via `$event.detail.value`. The active link gains
`aria-current="page"`.

The nearest shared vertical scroll container is the observation root.
Without one, the viewport is used. Set `offset` to the height covered by
a sticky heading, or zero for an uncovered reader. There is no `target`
prop. Link clicks respect reduced motion.
