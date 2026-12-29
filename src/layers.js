/*
The map layers for Gramps Web from the maps of the sources: a URL template
is passed on, a WMTS gets a function that reprojects its tiles, and a GeoJSON
file becomes the clip polygon.

What is loaded for a layer is kept between calls, keyed by what it depends
on, so that a layer that has not changed keeps the same clip and loadTile:
Gramps Web loads a layer's tiles again when they change.
*/

import {sourcesToMaps} from './sources.js'
import {isCapabilitiesUrl, parseCapabilities} from './wmts.js'
import {createLoader, maxZoom} from './reproject.js'

const TILE_SIZE = 512

// Promises of clip polygons by media handle and checksum
const clips = new Map()
// Promises of {loadTile, tileSize, maxzoom, bounds} by capabilities URL
const services = new Map()

function remember(cache, key, load) {
  if (!cache.has(key)) {
    const promise = load().catch(error => {
      cache.delete(key)
      throw error
    })
    cache.set(key, promise)
  }
  return cache.get(key)
}

const isPolygonal = geojson =>
  ['FeatureCollection', 'Feature', 'Polygon', 'MultiPolygon'].includes(
    geojson?.type,
  )

// The GeoJSON of a media object, or undefined if it can't be loaded: the map
// is then shown unclipped rather than not at all
async function loadClip(media, apiGet) {
  try {
    return await remember(
      clips,
      `${media.handle}:${media.checksum}`,
      async () => {
        const {data, error} = await apiGet(`/api/media/${media.handle}/file`)
        if (error) throw new Error(error)
        if (!isPolygonal(data)) throw new Error('not a GeoJSON polygon')
        return data
      },
    )
  } catch (error) {
    console.warn(`Clip polygon ${media.gramps_id ?? media.handle}:`, error)
    return undefined
  }
}

// The tile fields of a layer of a WMTS. If the WMTS can't be read, its
// tiles fail to load, which Gramps Web shows in the layer switcher.
async function loadService(url, fetchFn) {
  try {
    return await remember(services, url, async () => {
      const [address, layerId = ''] = url.split('#')
      const response = await fetchFn(address)
      if (!response.ok) throw new Error(`${response.status} ${address}`)
      const caps = parseCapabilities(await response.text(), layerId)
      const lat = caps.bounds ? (caps.bounds[1] + caps.bounds[3]) / 2 : 47
      return {
        loadTile: createLoader(caps, {fetchFn, size: TILE_SIZE}),
        tileSize: TILE_SIZE,
        maxzoom: maxZoom(caps, lat, TILE_SIZE),
        ...(caps.bounds ? {bounds: caps.bounds} : {}),
      }
    })
  } catch (error) {
    console.warn(`WMTS ${url}:`, error)
    return {loadTile: () => Promise.reject(error)}
  }
}

async function mapToLayer(map, {apiGet, fetchFn}) {
  const {clipMedia, tiles, ...layer} = map
  const [clip, source] = await Promise.all([
    clipMedia ? loadClip(clipMedia, apiGet) : undefined,
    isCapabilitiesUrl(tiles) ? loadService(tiles, fetchFn) : {url: tiles},
  ])
  // The source's own bounds win over those of the service
  return {
    ...source,
    ...layer,
    ...(clip ? {clip} : {}),
  }
}

// The map layers of the sources, as Gramps Web's registerMapLayers expects
export function buildLayers(
  sources,
  {apiGet, fetchFn = (...args) => fetch(...args)},
) {
  return Promise.all(
    sourcesToMaps(sources).map(map => mapToLayer(map, {apiGet, fetchFn})),
  )
}
