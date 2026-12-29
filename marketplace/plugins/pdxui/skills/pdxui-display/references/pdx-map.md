### `<pdx-map>`

Choose places in a directory, load a map on request and synchronize pins with selection.

**Takes a DataSource:** bind one to `:source`.

Use `pdx-map` with `:items` or `:source` (a DataSource's loaded page).
Supply unique string ids and labels. Entries without valid lat/lng stay in
the list. Bind `::selected` to the id or read `event.detail.item` on
`pdx-select`. The default directory makes no map requests.
Offer `provider="openstreetmap"` only where its tile policy permits.
Keep the attribution visible. Explain the provider and wait for consent.
For custom cartography pass a stable `:adapter` with name, attribution
and tile(z,x,y) or connect(host, context). Load the SDK inside connect,
handle context.signal and return update(points, selectedId) and dispose().
On `pdx-error` keep the list usable.

Pass `mapLayers('openstreetmap', objects)` from `@pdxui/ui/map/providers`
as the adapter. Read the enabled layers inside `objects` and return paths
with an id, accessible label and latitude/longitude points. Use `closed: true`
for a polygon. Updating the overlays keeps the camera and tile cache.
The directory provides interactive pins and works without loading tiles.
Only visible tiles are requested. Supply filtered items for a remote directory.

For one Google view per selected stop use `googleMapsEmbed(browserKey)` as the
adapter. Without a key this returns null. Opening the panel contacts Google
with the selected coordinates. Changing the adapter closes that session.
Keep the panel at least 200 by 200 pixels. Follow the
[Maps Embed setup](https://developers.google.com/maps/documentation/embed/embedding-map)
for the browser key and its restrictions. The frame manages its own controls.
Use the tile adapter when you need custom vector layers.

| Prop | Attr | Type | Default | Notes |
|---|---|---|---|---|
| `items` | — | MapLocation[] | `[]` | Stable id, label, optional description, lat and lng in decimal degrees. |
| `source` | — | import('@pdxui/core').DataSource<MapLocation> \| null | `null` | Follow the current page of a DataSource in preference to items. |
| `provider` | `provider` | 'openstreetmap' \| null | `null` | Enable OpenStreetMap by name. No provider is contacted until the user opens the map. |
| `adapter` | — | Exclude<MapProvider, string> \| null | `null` | An application-owned XYZ source or map adapter takes precedence over provider. |
| `label` | `label` | string | `''` | Visible label text. |
| `height` | `height` | number | `360` |  |
| `pageSize` | `pagesize` | number | `12` | Number of visible list entries. The map uses the entire loaded page. |
| `selected` | `selected` | string | `''` | Synchronize list, marker and detail by id. |

**API (via `:ref`)**

| Call | Notes |
|---|---|
| `showMap()` | Open only after the user has agreed to contact the current provider. |
| `hideMap()` | Revoke this activation and release the current provider. |
| `select(id)` | Select an entry, reveal it in the list and centre its marker when available. |
| `fit()` | Show all loaded pins. |
| `zoom(factor)` | Zoom around the centre by a positive scale factor. |

**Events:** `pdx-error` → `detail: { error: unknown }` — Fired when an error occurs.; `pdx-select` → `detail: { item: MapLocation }` — Fired when an item is selected.; `selected-change` → `detail: { value: string }` — Fired when the component writes `selected`. Does not bubble.

**Renders:** roles `alert` · `group` · `img` · `region` · `status`

**Slot:** `detail`

**Parts:** `[data-part="controls"]` — Provider choice and camera controls.; `[data-part="toggle"]` — Open or close the named provider.; `[data-part="map"]` — The map and its visible attribution.; `[data-part="surface"]` — Sized map area.; `[data-part="attribution"]` — Provider credit.; `[data-part="list"]` — Places on the current list page.; `[data-part="number"]` — Position in the directory.; `[data-part="pages"]` — List navigation.


#### Examples

_From the component's demo, one per section. They illustrate the markup and the calls: `...` marks
code left out, and a script is the part that matters, not a whole file. The props and events they use
are checked against the manifest above._

**A walk through Milan** — Choose a stop below. Opening the map requests visible tiles from OpenStreetMap. Drag to pan, pinch or use Ctrl / ⌘ + wheel to zoom. With the map focused, use arrows, +, − and Home.

```html
<pdx-map label="Milan landmarks" provider="openstreetmap" :items="stops" ::selected="current"></pdx-map>
<aside>
  <div>
    <span class="pdx-txt-small">Selected stop</span>
    <strong>{{ stop.label }}</strong>
  </div>
  <a class="pdx-ink-inherit" :href="directions" target="_blank" rel="noopener noreferrer">Walking directions in Google Maps ↗</a>
</aside>
```

```js
const stops = [
  { id: 'duomo', label: 'Duomo di Milano', description: 'Cathedral square', lat: 45.46417, lng: 9.19139 },
  { id: 'castle', label: 'Castello Sforzesco', description: 'Castle courtyard', lat: 45.47, lng: 9.17861 },
  { id: 'brera', label: 'Pinacoteca di Brera', description: 'Art gallery', lat: 45.47194, lng: 9.18806 },
];
let current = $signal('duomo');
const stop = $derived(stops.find(item => item.id === current) ?? stops[0]);
const directions = $derived('https://www.google.com/maps/dir/?api=1&destination='
  + encodeURIComponent(stop.lat + ',' + stop.lng) + '&travelmode=walking');
```

**Delivery area and route** — Open the map to load visible OpenStreetMap tiles. Toggle the depot area and the route independently. The pins stay selectable.

```html
<div class="options">
  <pdx-switch label="Delivery area" ::checked="zone" />
  <pdx-switch label="Courier route" ::checked="line" />
</div>
<pdx-map label="Dispatch" :items="stops" :adapter="tiles" ::selected="current" />
<h3 class="pdx-txt-heading">Embed the selected stop in Google Maps</h3>
<p class="pdx-txt-small pdx-ink-muted">Google Maps Embed requires a browser API key. The local directory and OpenStreetMap example work without a Google key. Enable Maps Embed API, restrict the key to this API and your website, then open the map. A browser key is visible in the iframe URL. Only that action contacts Google. Clear the field to remove the frame.</p>
<label>Maps Embed browser key <input type="password" autocomplete="off" ::value="key" /></label>
<pdx-map label="Stop details" :items="stops" :adapter="embed" ::selected="current" />
```

```js
import { googleMapsEmbed, mapLayers } from '@pdxui/ui/map/providers';

const stops = [
  { id: 'depot', label: 'Depot', lat: 45.4662, lng: 9.18 },
  { id: 'market', label: 'Market', lat: 45.464, lng: 9.191 },
  { id: 'gallery', label: 'Gallery', lat: 45.4719, lng: 9.188 },
];
let current = $signal('depot');
let zone = $signal(true);
let line = $signal(true);
let key = $signal('');
const embed = $derived(googleMapsEmbed(key));
const tiles = mapLayers('openstreetmap', () => [
  ...(zone ? [{ id: 'district', label: 'Delivery area', closed: true, points: stops }] : []),
  ...(line ? [{ id: 'path', label: 'Courier route', points: [stops[0], { lat: 45.47, lng: 9.182 }, stops[2]] }] : []),
]);
```

**Find a pickup point** — Search by name or opening hours. The directory follows the filtered page of a DataSource. Even a counter without coordinates can accept a reservation.

```html
<pdx-input aria-label="Search pickup points" placeholder="Try park or Sunday" ::value="term"></pdx-input>
<pdx-map role="group" aria-label="Pickup points" label="Pickup points" :source="points" @pdx-select="reserve"></pdx-map>
<output>{{ receipt }}</output>
```

```js
import { createDataSource, onDestroy } from '@pdxui/core';
const points = createDataSource({
  data: [
    { id: 'north', label: 'North station', description: 'Daily · 08:00–20:00' },
    { id: 'park', label: 'Park entrance', description: 'Sunday · 09:00–15:00' },
    { id: 'east', label: 'East gate', description: 'Weekdays · 08:00–18:00' },
    { id: 'river', label: 'Riverside market', description: 'Saturday · 10:00–16:00' },
  ],
  pageSize: 0,
});
let term = $signal('');
let receipt = $signal('');
$effect(() => { points.setSearch(term, ['label', 'description']); });
function reserve(e: CustomEvent) {
  receipt = 'Pickup point for this order · ' + e.detail.item.label;
}
onDestroy(() => points.dispose());
```

**Explore an event venue** — Open the floor plan and pick a room to find the next session. This adapter draws the layout on your device. It uses room IDs for placement and never contacts a tile server.

```html
<pdx-map label="Ground floor" :adapter="plan" :items="rooms" :height="260" selected="hall"></pdx-map>
```

```js
const rooms = [
  { id: 'hall', label: 'Main hall', description: '09:00 · Opening keynote', lat: 45.4642, lng: 9.1914 },
  { id: 'studio', label: 'Studio', description: '10:00 · Print workshop', lat: 45.4643, lng: 9.1916 },
  { id: 'lounge', label: 'Lounge', description: '11:30 · Meet the artists', lat: 45.4641, lng: 9.1916 },
];
const plan = {
  name: 'Ground floor',
  attribution: 'Festival guide · Illustrative floor plan',
  connect(host: HTMLElement, context: { select(id: string): void }) {
    const floor = document.createElement('div');
    floor.style.cssText = 'block-size:100%;display:grid;grid-template-columns:4fr 3fr;gap:0.6rem;padding:1rem;box-sizing:border-box;background:var(--pdx-color-surface)';
    host.append(floor);
    const buttons = rooms.map(room => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.room = room.id;
      button.textContent = room.label;
      button.style.cssText = 'min-inline-size:0;white-space:normal;overflow-wrap:anywhere;border:2px solid currentColor;border-radius:var(--pdx-radius-lg);font-weight:600;cursor:pointer';
      if (room.id === 'hall') button.style.gridRow = 'span 2';
      button.onclick = () => context.select(room.id);
      floor.append(button);
      return button;
    });
    return {
      update(points: { id: string }[], selected: string) {
        for (const button of buttons) {
          button.hidden = !points.some(item => item.id === button.dataset.room);
          const active = button.dataset.room === selected;
          button.setAttribute('aria-pressed', String(active));
          button.style.background = active ? 'var(--pdx-color-primary-soft)' : 'var(--pdx-color-surface)';
          button.style.color = active ? 'var(--pdx-color-primary-ink)' : 'var(--pdx-color-text)';
        }
      },
      dispose() { floor.remove(); },
    };
  },
};
```

