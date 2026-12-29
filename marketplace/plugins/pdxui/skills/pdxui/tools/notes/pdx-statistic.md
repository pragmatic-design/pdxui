Use `compareMetric({ value, previous, target })` from core to calculate direction, fractional change and distance to goal. A zero baseline yields a null relative change. For latency or costs pass `better: 'lower'` and disable automatic trend colors. Describe the improvement with text.

A missing reading and zero have different meanings. Keep the period visible, replace missing data with a status message and omit its trend, sparkline and progress. For a real zero keep all three. Give progress a target label in the same currency as the value and give the sparkline a localized summary. Update a single live status when the report changes.

For schema-based loading use the same visible fields for content and placeholders. Reserve the layout and place the decorative shapes under `@loading` with `@await (ready) { minMs: 150 }` so cache hits skip them. Set aria-busy on the region and keep the controls outside the placeholders.
