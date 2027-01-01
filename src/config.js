/*
The plugin's configuration for the tree, which owners edit on its settings
page:

  {
    layers: [
      {
        id,                // stable, so the map remembers which are on
        title,             // the name in the layer switcher
        url,               // a tile URL template or WMTS capabilities
        attribution,       // optional, shown on the map
        bounds,            // optional [west, south, east, north]
        transparentWhite,  // optional, see tiles.js
      },
    ],
  }
*/

import {isTileUrl} from './tiles.js'
import {isCapabilitiesUrl} from './wmts.js'

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

const isText = value => typeof value === 'string' && value.trim() !== ''

export const isMapUrl = url =>
  isTileUrl(url?.trim()) || isCapabilitiesUrl(url?.trim())

export function isBounds(bounds) {
  if (!Array.isArray(bounds) || bounds.length !== 4) return false
  if (!bounds.every(Number.isFinite)) return false
  const [west, south, east, north] = bounds
  return (
    west < east &&
    south < north &&
    west >= -180 &&
    east <= 180 &&
    south >= -90 &&
    north <= 90
  )
}

// Bounds typed as "west, south, east, north": the bounds, undefined for an
// empty text, or null if they are invalid
export function parseBounds(text) {
  if (!isText(text)) return undefined
  const bounds = text.split(',').map(part => Number(part.trim()))
  return isBounds(bounds) ? bounds : null
}

export const formatBounds = bounds => (bounds ? bounds.join(', ') : '')

// The fields of a layer that are invalid, as {field: message}, with field
// one of title, url and bounds
export function checkLayer({title, url, bounds}) {
  const errors = {}
  if (!isText(title)) errors.title = 'Enter a title'
  if (!isMapUrl(url)) errors.url = 'Enter a tile URL or WMTS capabilities'
  if (bounds !== undefined && !isBounds(bounds)) {
    errors.bounds = 'Enter west, south, east and north in degrees'
  }
  return errors
}

// The valid layers of a configuration, tidied up. A layer is left out if a
// field is invalid or its id is taken.
export function getLayers(config) {
  const ids = new Set()
  const layers = Array.isArray(config?.layers) ? config.layers : []
  return layers.flatMap(entry => {
    if (!entry || typeof entry !== 'object') return []
    const {id, title, url, attribution, bounds, transparentWhite} = entry
    if (!ID_PATTERN.test(id ?? '') || ids.has(id)) return []
    if (Object.keys(checkLayer(entry)).length > 0) return []
    ids.add(id)
    return [
      {
        id,
        title: title.trim(),
        url: url.trim(),
        attribution: isText(attribution) ? attribution.trim() : '',
        ...(bounds ? {bounds: [...bounds]} : {}),
        transparentWhite: transparentWhite === true,
      },
    ]
  })
}

// An id that none of `layers` has
export function newLayerId(layers) {
  const taken = new Set(layers.map(layer => layer.id))
  let id
  do {
    id = `map-${Math.random().toString(36).slice(2, 8)}`
  } while (taken.has(id))
  return id
}
