/*
Reading the capabilities of a WMTS: a map service whose tiles are in a tile
matrix set of some coordinate system. A source's map:tiles can be the URL of
the capabilities document, with the layer's identifier after a # if the
service has several layers.
*/

import {epsgCode, getSystem, isSupported} from './crs.js'

// Metres per pixel at scale 1 in WMTS: the standard pixel size of 0.28 mm
const PIXEL_SIZE = 0.00028

const TILE_PLACEHOLDERS = /\{(z|x|y|quadkey|bbox-epsg-3857)\}/

// Whether `url` names WMTS capabilities rather than tiles
export function isCapabilitiesUrl(url) {
  return (
    typeof url === 'string' &&
    !TILE_PLACEHOLDERS.test(url) &&
    /WMTSCapabilities\.xml|[?&]request=getcapabilities/i.test(url)
  )
}

const children = (element, name) =>
  [...(element?.children ?? [])].filter(child => child.localName === name)

const child = (element, name) => children(element, name)[0]

const text = (element, name) => child(element, name)?.textContent.trim() ?? ''

const numbers = value => value.trim().split(/\s+/).map(Number)

function parseMatrix(element, northingFirst) {
  const [first, second] = numbers(text(element, 'TopLeftCorner'))
  return {
    id: text(element, 'Identifier'),
    resolution: Number(text(element, 'ScaleDenominator')) * PIXEL_SIZE,
    originEasting: northingFirst ? second : first,
    originNorthing: northingFirst ? first : second,
    tileWidth: Number(text(element, 'TileWidth')),
    tileHeight: Number(text(element, 'TileHeight')),
    matrixWidth: Number(text(element, 'MatrixWidth')),
    matrixHeight: Number(text(element, 'MatrixHeight')),
  }
}

// [west, south, east, north] of the layer in degrees, or undefined
function layerBounds(layer) {
  const box = child(layer, 'WGS84BoundingBox')
  if (!box) return undefined
  const [west, south] = numbers(text(box, 'LowerCorner'))
  const [east, north] = numbers(text(box, 'UpperCorner'))
  const bounds = [west, south, east, north]
  return bounds.every(Number.isFinite) ? bounds : undefined
}

// The layer `layerId`, or the first, of the capabilities document `xml`, as
// {template, style, matrixSet, epsg, matrices, bounds}. Throws if the layer
// has no tile URL template or no tile matrix set in a supported system.
export function parseCapabilities(xml, layerId = '') {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  const contents = child(doc.documentElement, 'Contents')
  const layers = children(contents, 'Layer')
  const layer = layerId
    ? layers.find(l => text(l, 'Identifier') === layerId)
    : layers[0]
  if (!layer) {
    throw new Error(`The WMTS has no layer ${layerId || ''}`.trim())
  }
  const template = children(layer, 'ResourceURL')
    .find(url => url.getAttribute('resourceType') === 'tile')
    ?.getAttribute('template')
  if (!template) {
    throw new Error('The WMTS layer has no tile URL template')
  }
  const styles = children(layer, 'Style')
  const style =
    styles.find(s => s.getAttribute('isDefault') === 'true') ?? styles[0]
  const linked = children(layer, 'TileMatrixSetLink').map(link =>
    text(link, 'TileMatrixSet'),
  )
  const sets = children(contents, 'TileMatrixSet')
    .filter(set => linked.includes(text(set, 'Identifier')))
    .map(set => ({set, epsg: epsgCode(text(set, 'SupportedCRS'))}))
    .filter(({epsg}) => isSupported(epsg))
  // Web Mercator needs no reprojection
  const chosen = sets.find(({epsg}) => epsg === 3857) ?? sets[0]
  if (!chosen) {
    throw new Error('The WMTS has no tile matrix set in a supported system')
  }
  const {northingFirst} = getSystem(chosen.epsg)
  return {
    template,
    style: style ? text(style, 'Identifier') : 'default',
    matrixSet: text(chosen.set, 'Identifier'),
    epsg: chosen.epsg,
    matrices: children(chosen.set, 'TileMatrix').map(m =>
      parseMatrix(m, northingFirst),
    ),
    bounds: layerBounds(layer),
  }
}

// The URL of a tile of a WMTS layer
export function fillTemplate(caps, matrix, row, col) {
  return caps.template
    .replaceAll('{Style}', caps.style)
    .replaceAll('{TileMatrixSet}', caps.matrixSet)
    .replaceAll('{TileMatrix}', matrix.id)
    .replaceAll('{TileRow}', row)
    .replaceAll('{TileCol}', col)
}
