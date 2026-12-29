/*
Coordinate systems of map services that the plugin can reproject to Web
Mercator: the Austrian Gauss-Krüger systems on MGI and ETRS89 / UTM.
*/

import proj4 from 'proj4'

// MGI to WGS 84, EPSG transformation 1618
const MGI =
  '+ellps=bessel +towgs84=577.326,90.129,463.919,5.137,1.474,5.297,2.4232 +units=m +no_defs'

const gaussKrueger = (lon0, x0) =>
  `+proj=tmerc +lat_0=0 +lon_0=${lon0} +k=1 +x_0=${x0} +y_0=-5000000 ${MGI}`

const utm = zone => `+proj=utm +zone=${zone} +ellps=GRS80 +units=m +no_defs`

// By EPSG code: the proj4 definition, and whether the system's axes are
// northing first, as WMTS capabilities then give coordinates
const SYSTEMS = {
  3857: ['EPSG:3857', false],
  31254: [gaussKrueger(10.333333333333334, 0), true],
  31255: [gaussKrueger(13.333333333333334, 0), true],
  31256: [gaussKrueger(16.333333333333332, 0), true],
  31257: [gaussKrueger(10.333333333333334, 150000), true],
  31258: [gaussKrueger(13.333333333333334, 450000), true],
  31259: [gaussKrueger(16.333333333333332, 750000), true],
  25832: [utm(32), false],
  25833: [utm(33), false],
}

// The EPSG code in a CRS name such as urn:ogc:def:crs:EPSG::31258 or
// EPSG:31258, or null
export function epsgCode(name) {
  const match = /EPSG[:\d.]*:(\d+)$/i.exec(name?.trim() ?? '')
  return match ? Number(match[1]) : null
}

export function isSupported(epsg) {
  return epsg in SYSTEMS
}

// {toProjected([lon, lat]) -> [easting, northing], northingFirst}, or null
// for an unsupported system
export function getSystem(epsg) {
  if (!isSupported(epsg)) return null
  const [definition, northingFirst] = SYSTEMS[epsg]
  const converter = proj4('WGS84', definition)
  return {
    toProjected: lonLat => converter.forward(lonLat),
    northingFirst,
  }
}
