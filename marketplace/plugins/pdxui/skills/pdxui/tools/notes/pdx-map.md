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
