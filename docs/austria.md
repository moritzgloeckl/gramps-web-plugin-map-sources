# Historical cadastre maps of Austria

Links to the 19th-century cadastre (Franziszeischer Kataster, Urmappe) of
the Austrian states, as the services worked with Gramps Web on 1 January 2027. They are not part of the plugin, and the services can change at any
time.

**Check the terms of each service for your own use before you add it.**
Whether you may use a service can depend on who uses your tree and how, for
example whether Gramps Web runs privately or on a paid hosting service.

| State            | Service                                | Notes                                                                           |
| ---------------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| Burgenland       | none from the state                    | Hungarian until 1921                                                            |
| Kärnten          | KAGIS WMTS, EPSG:31258                 | Reprojected by the plugin; the area around the state is white, see below        |
| Niederösterreich | none                                   | The Landesarchiv has scanned its sheets, but they are not georeferenced         |
| Oberösterreich   | none                                   | The DORIS service needs a token since October 2026; the scans can be downloaded |
| Salzburg         | Land Salzburg, ArcGIS MapServer        | Slow at times                                                                   |
| Steiermark       | Land Steiermark, ArcGIS ImageServer    | Not yet digitised in the north-east (Mariazell – Semmering)                     |
| Tirol            | Tiroler Landesarchiv, ArcGIS MapServer | A selection of about 18 cadastral communities                                   |
| Vorarlberg       | Land Vorarlberg, WMS                   | The sheets' margins reach across the border                                     |
| Wien             | Stadt Wien, WMS                        | A redrawn version of the cadastre of 1817–1829, not the scans                   |

For the URL field:

- Kärnten: `https://gis.ktn.gv.at/OGD/rtc/default/franzi_epsg31258/WMTSCapabilities.xml`,
  with "Make white transparent"
- Salzburg: `https://service.salzburg.gv.at/arcgis/rest/services/FranzKataster_Land_Salzburg/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image`
- Steiermark: `https://gis.stmk.gv.at/image/rest/services/OGD_RDATA/FranziszeischerKataster/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image`
- Tirol: `https://gis.tirol.gv.at/arcgis/rest/services/Service_Public/historische_Karten_Detailkarten/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&transparent=true&layers=show:364&f=image`
- Vorarlberg: `https://vogis.cnv.at/mapserver/mapserv?map=i_historischekarten_r_wms.map&SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=urmappe&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/vnd.jpeg-png&TRANSPARENT=true`
- Wien: `https://data.wien.gv.at/daten/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=FRANZKATOGD,FRANZKATTEXTEOGD&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=true`

Approximate areas for the Area field, as west, south, east, north:

| State      | Area                       |
| ---------- | -------------------------- |
| Kärnten    | 12.65, 46.37, 15.07, 47.13 |
| Salzburg   | 12.07, 46.94, 13.99, 48.04 |
| Steiermark | 13.54, 46.58, 16.23, 47.82 |
| Tirol      | 10.10, 46.65, 12.97, 47.75 |
| Vorarlberg | 9.53, 46.84, 10.24, 47.60  |
| Wien       | 16.18, 48.11, 16.58, 48.33 |

## Screenshots

Graz. Map: Land Steiermark, CC BY 4.0.

![The Franziscean Cadastre of Graz with the layer switcher](styria-graz.jpg)

Klagenfurt, reprojected from EPSG:31258. Map: Land Kärnten – KAGIS, CC BY
4.0, reprojected.

![Klagenfurt in the Franziscean Cadastre](carinthia-reprojected.jpg)

The same at 45 % over today's streets. Map: Land Kärnten – KAGIS, CC BY 4.0,
reprojected. Base map: OpenFreeMap © OpenMapTiles, data © OpenStreetMap
contributors.

![Klagenfurt in the Franziscean Cadastre over today's streets](carinthia-alignment.jpg)

Kärnten with its white made transparent, ending at the border with Salzburg
on the Katschberg. Map: Land Kärnten – KAGIS, CC BY 4.0, reprojected. Base
map: OpenFreeMap © OpenMapTiles, data © OpenStreetMap contributors.

![The cadastre of Kärnten ending at the state border](carinthia-katschberg.jpg)

Salzburg, Steiermark and Kärnten meeting in the Lungau. Maps: Land Salzburg,
Land Steiermark, Land Kärnten – KAGIS, each CC BY 4.0. Base map: OpenFreeMap
© OpenMapTiles, data © OpenStreetMap contributors.

![Three cadastre maps joining at the state borders](three-states.jpg)

A map whose tiles fail to load:

![The layer switcher saying that a map could not be loaded](failed-tiles.jpg)
