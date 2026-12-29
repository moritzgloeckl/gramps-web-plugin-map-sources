/*
Gramps Web plugin: shows the tree's sources that have a map:tiles attribute
as layers on the map, see sources.js
*/

import {sourcesToLayers, sourcesUrl} from './sources.js'

export async function register(host) {
  host.registerMapLayers(async appState => {
    const {data, error} = await appState.apiGet(sourcesUrl())
    if (error) {
      throw new Error(error)
    }
    return sourcesToLayers(data)
  })
}
