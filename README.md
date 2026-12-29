# Maps from sources

A [Gramps Web](https://www.grampsweb.org/) plugin that shows map services,
such as historical cadastral maps, as layers on the map. Each map is a
source in your tree: genealogists cite historical maps as sources anyway,
and this way the map is both the evidence and the way to look at it.

The plugin ships no maps. It shows the sources of your tree that have a
`map:tiles` attribute. They appear under "External" in the layer switcher
of the map, off until you switch them on, with an opacity slider and the
source's attribution on the map.

Requires a Gramps Web whose plugins can add map layers
(`registerMapLayers`, proposed in
[gramps-web#1583](https://github.com/gramps-project/gramps-web/issues/1583)).

![The Franziscean Cadastre of Graz in the map view of Gramps Web](docs/styria-graz.jpg)

[Austria](docs/austria.md) lists the historical cadastre maps of the
Austrian states as they worked in December 2026, with more screenshots.

## Adding a map

Add a source with

| Field                  | Content                                                             |
| ---------------------- | ------------------------------------------------------------------- |
| Title                  | The name of the map in the layer switcher                           |
| Author, Pub. info      | The attribution shown on the map, e.g. the provider and the licence |
| Attribute `map:tiles`  | The tile URL template of the map service, see below                 |
| Attribute `map:bounds` | Optional: the area the map covers, as `[[lat, lng], [lat, lng]]`    |

`map:bounds` has the same format as for images placed on the map. With it,
the map is only listed where it covers the map view, and no tiles are
requested outside.

The URL template takes one of these forms:

- XYZ tiles: `https://example.org/tiles/{z}/{x}/{y}.png`, or `{quadkey}`
- WMTS with a Web Mercator tile matrix set (`GoogleMapsCompatible`,
  `WebMercatorQuad`), e.g. `.../{z}/{y}/{x}.png`
- WMS GetMap: `...?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=...&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=true`
- ArcGIS MapServer `export` or ImageServer `exportImage`:
  `...?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png&f=image`
- The capabilities of a WMTS, `.../WMTSCapabilities.xml` or
  `...?SERVICE=WMTS&REQUEST=GetCapabilities`, followed by `#` and the layer's
  identifier if the service has several layers. The plugin reads the tile
  matrix set from it and, if it is not Web Mercator, reprojects the tiles in
  the browser. It knows the Austrian Gauss-Krüger systems (EPSG:31254 to 31259) and ETRS89 / UTM 32N and 33N (EPSG:25832, 25833).

The tiles are loaded by each user's browser straight from the service, so
the service has to be public, serve its tiles over HTTPS and allow
cross-origin requests (CORS). If a map's tiles fail to load, the layer
switcher says so.

### Clipping a map

Some services fill the area around their map with white or grey, which
covers the maps of neighbouring regions. Attach a GeoJSON file with the
region's boundary (a Polygon or MultiPolygon, `.geojson`) to the source as
a media object: the map is then transparent outside it. The first GeoJSON
file among the source's media counts.

Whether you may use a map service is between you and its provider: check
its terms before you add it. Private sources, and so their maps, are only
shown to users who may see private records.

### Example

The Franziscean Cadastre of Styria, published by Land Steiermark as open
government data under CC BY 4.0:

- Title: `Franziszeischer Kataster Steiermark`
- Author: `Land Steiermark`
- Pub. info: `CC BY 4.0`
- `map:tiles`: `https://gis.stmk.gv.at/image/rest/services/OGD_RDATA/FranziszeischerKataster/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image`
- `map:bounds`: `[[46.58, 13.54], [47.82, 16.23]]`

## Developing

```sh
npm install
npm run dev
```

This rebuilds `dist/plugin.js` on every change and serves it with
`manifest.json` at `http://localhost:8002`. In the frontend config of a
local Gramps Web, set

```js
window.grampsjsConfig = {pluginDevUrl: 'http://localhost:8002/plugin.js'}
```

and reload. `npm test` runs the tests, `npm run check` the checks of the
plugin mirror on the build.
