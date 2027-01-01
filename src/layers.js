/*
The map layers for Gramps Web from the configured maps: a tile URL is passed
on, and a WMTS gets a function that reprojects its tiles. A map whose white
is made transparent loads its tiles itself, see tiles.js.
*/

import {fillTileUrl, loadTransparentTile} from './tiles.js'
import {isCapabilitiesUrl, parseCapabilities} from './wmts.js'
import {createLoader} from './reproject.js'

// A loadTile for a WMTS that reads its capabilities with the first tile, so
// that the service is only contacted once the layer is switched on. If the
// capabilities can't be read, the layer's tiles fail to load, which Gramps
// Web shows in the layer switcher.
function wmtsLoader(url, {fetchFn, transparentWhite}) {
  let loader
  const load = async () => {
    const [address, layerId = ''] = url.split('#')
    const response = await fetchFn(address)
    if (!response.ok) throw new Error(`${response.status} ${address}`)
    const caps = parseCapabilities(await response.text(), layerId)
    return createLoader(caps, {fetchFn, transparentWhite})
  }
  return async tile => {
    loader ??= load()
    return (await loader)(tile)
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
