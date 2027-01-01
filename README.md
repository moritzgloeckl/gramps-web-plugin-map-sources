# Map sources

A [Gramps Web](https://www.grampsweb.org/) plugin that shows map services
of your choice, such as historical cadastral maps, as layers on the map.

The plugin ships no maps. The owners of a tree add the maps they may use on
the plugin's page, "Map sources", which Settings → Plugins links to and
where owners can also put it in the menu. The maps appear under "External"
in the layer switcher of the map, off until you switch them on, with an
opacity slider and their attribution on the map.

![The plugin's page with two maps](docs/settings.jpg)

[Austria](docs/austria.md) collects links to the historical cadastre maps
of the Austrian states. Check the terms of a service for your own use
before you add it.

Requires a Gramps Web with plugin API 1.2, whose plugins can add map layers
(`registerMapLayer`, proposed in
[gramps-web#1891](https://github.com/gramps-project/gramps-web/pull/1891)).

## Adding a map

On the plugin's page, add a map with

| Field                  | Content                                                                |
| ---------------------- | ---------------------------------------------------------------------- |
| Title                  | The name of the map in the layer switcher                              |
| URL                    | The map service, see below                                             |
| Attribution            | Shown on the map, e.g. the provider and the licence                    |
| Area                   | Optional: west, south, east and north in degrees                       |
| Make white transparent | For a service that fills the area around its map with white, see below |

and save. The map shows after the page is reloaded, since Gramps Web takes
the maps when the plugin loads. After saving, the page loads a tile of each
map from the middle of its area and says if that fails, for example because
the URL is wrong or the service doesn't allow cross-origin requests.

With an area, the map is only listed where it covers the map view, and no
tiles are requested outside.

The URL takes one of these forms:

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
  the browser. It knows the Austrian Gauss-Krüger systems (EPSG:31254 to 31259) and ETRS89 / UTM 32N and 33N (EPSG:25832, 25833). The capabilities
  are only read once the map is switched on.

The tiles are loaded by each user's browser straight from the service, so
the service has to be public, serve its tiles over HTTPS and allow
cross-origin requests (CORS). It sees the user's IP address, but only for
maps the user switches on.

### Making white transparent

Some services fill the area around their map with white, which covers the
maps of neighbouring regions. With "Make white transparent", the plugin
loads the tiles itself and leaves out their white pixels. The paper of
historical maps is usually not pure white and stays.

### Terms and privacy

Whether you may use a map service is between you and its provider: check
its terms before you add it. They can depend on who uses your tree and how,
for example whether Gramps Web runs privately or on a paid hosting service.

The maps are kept in the tree's configuration, which everyone with access
to the tree can read, guests included. Don't put keys or tokens into a URL.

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
