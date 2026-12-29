/*
Map layers from the tree's sources. A source with a `map:tiles` attribute,
the tile URL template of a map service, is shown as a layer on the map:

- its title names the layer,
- its author and publication info are the attribution shown on the map,
- an optional `map:bounds` attribute, [[lat, lng], [lat, lng]] as for media
  on the map, is the area the map covers.
*/

export const TILES_ATTRIBUTE = 'map:tiles'
export const BOUNDS_ATTRIBUTE = 'map:bounds'

export const DEFAULT_OPACITY = 0.8

const KEYS = ['handle', 'gramps_id', 'title', 'author', 'pubinfo']

// The API URL of the sources with a map:tiles attribute
export function sourcesUrl() {
  const rules = {
    rules: [
      {name: 'HasAttribute', values: [TILES_ATTRIBUTE, '.*'], regex: true},
    ],
  }
  const keys = [...KEYS, 'attribute_list'].join(',')
  return `/api/sources/?keys=${keys}&rules=${encodeURIComponent(
    JSON.stringify(rules)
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
        corner.every(Number.isFinite)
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

// The map layer of a source, or null without a map:tiles attribute
export function sourceToLayer(source) {
  const url = attributeValue(source, TILES_ATTRIBUTE)
  if (!url) return null
  const title = source.title?.trim() || source.gramps_id
  const credits = [source.author, source.pubinfo]
    .map(text => text?.trim())
    .filter(Boolean)
  const bounds = parseBounds(attributeValue(source, BOUNDS_ATTRIBUTE))
  return {
    name: source.handle,
    title,
    opacity: DEFAULT_OPACITY,
    url,
    attribution: credits.length > 0 ? credits.join(', ') : title,
    ...(bounds ? {bounds} : {}),
  }
}

// The map layers of the sources, by title
export function sourcesToLayers(sources) {
  return (sources ?? [])
    .map(sourceToLayer)
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title))
}
