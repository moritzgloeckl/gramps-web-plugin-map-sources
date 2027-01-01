/*
Checks a map when the owner saves it: whether its service gives a tile, as
the map would load it, in the middle of the map's area. Gramps Web shows
nothing for a map whose tiles fail to load, so the plugin's page tells the
owner instead.
*/

import {openWmts} from './layers.js'
import {HttpError, fillTileUrl} from './tiles.js'
import {isCapabilitiesUrl} from './wmts.js'

// The zoom of the tile that is checked, at which a town fills the map
const ZOOM = 12

// How long the check waits for the service, in seconds
const TIMEOUT = 20

// The Web Mercator tile {z, x, y} in the middle of `bounds`
// [west, south, east, north], or the tile of the whole world
export function middleTile(bounds) {
  if (!bounds) return {z: 0, x: 0, y: 0}
  const [west, south, east, north] = bounds
  const lon = (west + east) / 2
  const lat = (((south + north) / 2) * Math.PI) / 180
  const n = 2 ** ZOOM
  return {
    z: ZOOM,
    x: Math.floor(((lon + 180) / 360) * n),
    y: Math.floor(((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * n),
  }
}

// Why the tiles of `map` can't be loaded, as [text, ...args] to translate,
// or null if a tile loads
export async function checkMap(
  map,
  {fetchFn = (...args) => fetch(...args), timeout = TIMEOUT} = {},
) {
  const controller = new AbortController()
  const {signal} = controller
  const timer = setTimeout(() => controller.abort(), timeout * 1000)
  // A request that fails without an answer: the browser tells no more
  const unreachable = new Error()
  const fetchChecked = (...args) =>
    fetchFn(...args).catch(error => {
      throw signal.aborted ? error : unreachable
    })
  try {
    if (isCapabilitiesUrl(map.url)) {
      const {caps, loadTile} = await openWmts(map.url, {
        fetchFn: fetchChecked,
        signal,
      })
      const tile = await loadTile({
        ...middleTile(map.bounds ?? caps.bounds),
        signal,
      })
      return tile
        ? null
        : ['The map service has no map in the middle of the area.']
    }
    const {z, x, y} = middleTile(map.bounds)
    const url = fillTileUrl(map.url, z, x, y)
    const response = await fetchChecked(url, {signal})
    if (!response.ok) throw new HttpError(response.status, url)
    const image = await createImageBitmap(await response.blob())
    image.close()
    return null
  } catch (error) {
    if (signal.aborted) {
      return ['The map service did not answer within %s seconds.', timeout]
    }
    if (error === unreachable) {
      return [
        'The map service could not be reached, or it does not let other websites load its maps (CORS).',
      ]
    }
    if (error instanceof HttpError) {
      return ['The map service answered with an error (HTTP %s).', error.status]
    }
    if (error instanceof DOMException) {
      return ['The map service did not answer with an image.']
    }
    return [error.message]
  } finally {
    clearTimeout(timer)
  }
}
