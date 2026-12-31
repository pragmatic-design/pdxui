# Basic (Static Data)

Simple grid from a static array. Columns auto-detected from data keys.

[All tasks](index.md) · [Component API](../pdx-data-grid.md)

Demo excerpt. Combine the template and script sections in a `.pdx` file. An ellipsis indicates omitted code.

```html
<div class="demo-container">
  <pdx-data-grid :data="basicData" label="Team members" striped hover></pdx-data-grid>
</div>
```

```js
import { basicData } from './state.pdx';
```
