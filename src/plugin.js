/*
Gramps Web plugin: shows map services that the tree's owners add on the
plugin's page as layers on the map, see config.js
*/

import {getLayers} from './config.js'
import {toMapLayer} from './layers.js'
import {connectHost} from './settings.js'

// Three stacked sheets
const ICON =
  'M12,3L21,8L12,13L3,8Z M3,12L4.8,11L12,15L19.2,11L21,12L12,17Z M3,16L4.8,15L12,19L19.2,15L21,16L12,21Z'

export async function register(host) {
  connectHost(host)
  getLayers(host.getTreeConfig()).forEach(map => {
    try {
      host.registerMapLayer(toMapLayer(map))
    } catch (error) {
      console.warn(`Map sources: leaving out "${map.title}":`, error)
    }
  })
  host.registerView({
    name: 'settings',
    tag: 'map-sources-settings',
    title: 'Map sources',
    icon: ICON,
  })
}
