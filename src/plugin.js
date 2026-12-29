/*
Gramps Web plugin: shows the tree's sources that have a map:tiles attribute
as layers on the map, see sources.js
*/

import {sourcesUrl} from './sources.js'
import {buildLayers} from './layers.js'

export async function register(host) {
  host.registerMapLayers(async appState => {
    const {data, error} = await appState.apiGet(sourcesUrl())
    if (error) {
      throw new Error(error)
    }
    return buildLayers(data, {
      apiGet: endpoint => appState.apiGet(endpoint),
    })
  })
}
