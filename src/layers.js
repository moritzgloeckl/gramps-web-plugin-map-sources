/*
The map layers for Gramps Web from the configured maps: a tile URL is passed
on, and a WMTS gets a function that reprojects its tiles. A map whose white
is made transparent loads its tiles itself, see tiles.js.
*/

import {HttpError, fillTileUrl, loadTransparentTile} from './tiles.js'
import {isCapabilitiesUrl, parseCapabilities} from './wmts.js'
import {createLoader} from './reproject.js'

// The capabilities of the WMTS at `url`, with the layer's identifier after a
// # if the service has several, and a loadTile that reprojects its tiles
export async function openWmts(url, {fetchFn, transparentWhite, signal}) {
  const [address, layerId = ''] = url.split('#')
  const response = await fetchFn(address, {signal})
  if (!response.ok) throw new HttpError(response.status, address)
  const caps = parseCapabilities(await response.text(), layerId)
  return {caps, loadTile: createLoader(caps, {fetchFn, transparentWhite})}
}

// A loadTile for a WMTS that reads its capabilities with the first tile, so
// that the service is only contacted once the layer is switched on. If the
// capabilities can't be read, the layer's tiles fail to load.
function wmtsLoader(url, options) {
  let wmts
  return async tile => {
    wmts ??= openWmts(url, options)
    return (await wmts).loadTile(tile)
  }
}

// The layer of a configured map, as host.registerMapLayer takes it
export function toMapLayer(map, {fetchFn = (...args) => fetch(...args)} = {}) {
  const {id, title, url, attribution, bounds, transparentWhite} = map
  const layer = {
    name: id,
    title,
    attribution,
    ...(bounds ? {bounds} : {}),
  }
  if (isCapabilitiesUrl(url)) {
    return {...layer, loadTile: wmtsLoader(url, {fetchFn, transparentWhite})}
  }
  if (transparentWhite) {
    return {
      ...layer,
      loadTile: ({z, x, y, signal}) =>
        loadTransparentTile(fillTileUrl(url, z, x, y), {fetchFn, signal}),
    }
  }
  return {...layer, url}
}
