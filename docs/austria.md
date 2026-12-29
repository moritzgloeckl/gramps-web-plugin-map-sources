# Historical cadastre maps of Austria

The 19th-century cadastre (Franziszeischer Kataster, Urmappe) of the Austrian
states, as these services worked with Gramps Web on 29 December 2026. They
are not part of the plugin and can change at any time. Check each provider's
terms before you add one; all of those below state CC BY 4.0.

| State            | Service                                | Notes                                                                    |
| ---------------- | -------------------------------------- | ------------------------------------------------------------------------ |
| Burgenland       | none public                            | Hungarian until 1921; its cadastral maps are only on Arcanum             |
| Kärnten          | KAGIS WMTS, EPSG:31258                 | Reprojected by the plugin; needs a clip file, the area around is white   |
| Niederösterreich | none public                            | Only unreferenced scans at the Landesarchiv                              |
| Oberösterreich   | none public                            | The DORIS service needs a token since late 2026; scans can be downloaded |
| Salzburg         | Land Salzburg, ArcGIS MapServer        | Slow at times                                                            |
| Steiermark       | Land Steiermark, ArcGIS ImageServer    | Not yet digitised in the north-east (Mariazell – Semmering)              |
| Tirol            | Tiroler Landesarchiv, ArcGIS MapServer | A selection of about 18 cadastral communities                            |
| Vorarlberg       | Land Vorarlberg, WMS                   | Needs a clip file, the sheets' margins reach across the border           |
| Wien             | Stadt Wien, WMS                        | A redrawn version of the cadastre of 1817–1829, not the scans            |

The `map:tiles` values:

- Kärnten: `https://gis.ktn.gv.at/OGD/rtc/default/franzi_epsg31258/WMTSCapabilities.xml`
- Salzburg: `https://service.salzburg.gv.at/arcgis/rest/services/FranzKataster_Land_Salzburg/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image`
- Steiermark: `https://gis.stmk.gv.at/image/rest/services/OGD_RDATA/FranziszeischerKataster/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image`
- Tirol: `https://gis.tirol.gv.at/arcgis/rest/services/Service_Public/historische_Karten_Detailkarten/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&transparent=true&layers=show:364&f=image`
- Vorarlberg: `https://vogis.cnv.at/mapserver/mapserv?map=i_historischekarten_r_wms.map&SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=urmappe&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/vnd.jpeg-png&TRANSPARENT=true`
- Wien: `https://data.wien.gv.at/daten/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=FRANZKATOGD,FRANZKATTEXTEOGD&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=true`

For the states without a cadastre, the BEV's third military survey
(Franzisco-Josephinische Landesaufnahme, 1870s) covers all of Austria:
`https://maps.bev.gv.at/tiles/EPO1/{z}/{x}/{y}.png`. Its tiles are opaque
everywhere.

## Screenshots

Klagenfurt, reprojected from EPSG:31258:

![Klagenfurt in the Franziscean Cadastre](carinthia-reprojected.jpg)

The same at 45 % over today's streets:

![Klagenfurt in the Franziscean Cadastre over today's streets](carinthia-alignment.jpg)

Salzburg, Steiermark and Kärnten meeting in the Lungau:

![Three cadastre maps joining at the state borders](three-states.jpg)

Vorarlberg, clipped at the border with Liechtenstein:

![The Urmappe of Vorarlberg ending at the border](vorarlberg-clipped.jpg)

A map whose tiles fail to load:

![The layer switcher saying that a map could not be loaded](failed-tiles.jpg)
