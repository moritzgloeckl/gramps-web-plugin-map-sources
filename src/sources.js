/*
Map layers from the tree's sources. A source with a `map:tiles` attribute is
shown as a layer on the map:

- `map:tiles` is the tile URL template of the map service, or the URL of the
  capabilities of a WMTS, see wmts.js,
- its title names the layer,
- its author and publication info are the attribution shown on the map,
- an optional `map:bounds` attribute, [[lat, lng], [lat, lng]] as for media
  on the map, is the area the map covers,
- an optional GeoJSON file among its media is a polygon outside of which the
  map is transparent, for services that fill the area around their data.
*/

export const TILES_ATTRIBUTE = 'map:tiles'
export const BOUNDS_ATTRIBUTE = 'map:bounds'

export const DEFAULT_OPACITY = 0.8

const KEYS = ['handle', 'gramps_id', 'title', 'author', 'pubinfo']

const GEOJSON_MIMES = ['application/geo+json', 'application/vnd.geo+json']

// The API URL of the sources with a map:tiles attribute, with their media
export function sourcesUrl() {
  const rules = {
    rules: [
      {name: 'HasAttribute', values: [TILES_ATTRIBUTE, '.*'], regex: true},
    ],
  }
  const keys = [...KEYS, 'attribute_list', 'media_list', 'extended'].join(',')
  return `/api/sources/?keys=${keys}&extend=media_list&rules=${encodeURIComponent(
    JSON.stringify(rules),
  )}`
}

function attributeValue(source, type) {
  const value = source.attribute_list?.find(attr => attr.type === type)?.value
  return typeof value === 'string' ? value.trim() : ''
}

// [west, south, east, north] from [[lat, lng], [lat, lng]] with the corners
// in any order, or undefined
export function parseBounds(value) {
  let corners
  try {
    corners = JSON.parse(value)
  } catch {
    return undefined
  }
  if (
    !Array.isArray(corners) ||
    corners.length !== 2 ||
    !corners.every(
      corner =>
        Array.isArray(corner) &&
        corner.length === 2 &&
        corner.every(Number.isFinite),
    )
  ) {
    return undefined
  }
  const [[latA, lngA], [latB, lngB]] = corners
  return [
    Math.min(lngA, lngB),
    Math.min(latA, latB),
    Math.max(lngA, lngB),
    Math.max(latA, latB),
  ]
}

export function isGeoJsonMedia(media) {
  return (
    GEOJSON_MIMES.includes(media?.mime) || /\.geojson$/i.test(media?.path ?? '')
  )
}

// The map of a source as {name, title, opacity, attribution, tiles, bounds,
// clipMedia}, or null without a map:tiles attribute. clipMedia is the first
// GeoJSON file among its media.
export function sourceToMap(source) {
  const tiles = attributeValue(source, TILES_ATTRIBUTE)
  if (!tiles) return null
  const title = source.title?.trim() || source.gramps_id
  const credits = [source.author, source.pubinfo]
    .map(text => text?.trim())
    .filter(Boolean)
  const bounds = parseBounds(attributeValue(source, BOUNDS_ATTRIBUTE))
  const clipMedia = source.extended?.media?.find(isGeoJsonMedia)
  return {
    name: source.handle,
    title,
    opacity: DEFAULT_OPACITY,
    attribution: credits.length > 0 ? credits.join(', ') : title,
    tiles,
    ...(bounds ? {bounds} : {}),
    ...(clipMedia ? {clipMedia} : {}),
  }
}

// The maps of the sources, by title
export function sourcesToMaps(sources) {
  return (sources ?? [])
    .map(sourceToMap)
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title))
}
