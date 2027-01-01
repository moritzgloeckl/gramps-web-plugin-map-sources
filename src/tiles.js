/*
Tile URL templates, and tiles whose white is made transparent: some map
services fill the area around their map with white, which would cover the
maps of neighbouring regions.
*/

const EARTH_HALF = 20037508.342789244

const TILE_PLACEHOLDERS = /\{(z|x|y|quadkey|bbox-epsg-3857)\}/g

// Channels at least this bright on all of red, green and blue count as white
const WHITE = 245

// An answer of a map service with an error status
export class HttpError extends Error {
  constructor(status, url) {
    super(`HTTP ${status} ${url}`)
    this.status = status
  }
}

// Whether `url` is an http(s) URL template with {z}/{x}/{y}, {quadkey} or,
// for WMS and ArcGIS services, {bbox-epsg-3857}, as Gramps Web takes them
export function isTileUrl(url) {
  if (typeof url !== 'string') return false
  const placeholders = url.match(TILE_PLACEHOLDERS) ?? []
  const hasTile =
    ['{z}', '{x}', '{y}'].every(p => placeholders.includes(p)) ||
    placeholders.includes('{quadkey}') ||
    placeholders.includes('{bbox-epsg-3857}')
  if (!hasTile) return false
  try {
    const {protocol} = new URL(url.replace(TILE_PLACEHOLDERS, '0'))
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

// [west, south, east, north] of tile z/x/y in EPSG:3857
export function tileBbox3857(z, x, y) {
  const size = (2 * EARTH_HALF) / 2 ** z
  return [
    -EARTH_HALF + x * size,
    EARTH_HALF - (y + 1) * size,
    -EARTH_HALF + (x + 1) * size,
    EARTH_HALF - y * size,
  ]
}

export function tileQuadkey(z, x, y) {
  let quadkey = ''
  for (let i = z; i > 0; i -= 1) {
    const mask = 1 << (i - 1)
    quadkey += ((x & mask ? 1 : 0) + (y & mask ? 2 : 0)).toString()
  }
  return quadkey
}

// The URL of tile z/x/y of a tile URL template, as the map fills it in
export function fillTileUrl(template, z, x, y) {
  return template
    .replaceAll('{z}', z)
    .replaceAll('{x}', x)
    .replaceAll('{y}', y)
    .replaceAll('{quadkey}', tileQuadkey(z, x, y))
    .replaceAll('{bbox-epsg-3857}', tileBbox3857(z, x, y).join(','))
}

// Makes the white pixels of RGBA `pixels` transparent, in place
export function makeWhiteTransparent(pixels) {
  for (let i = 0; i < pixels.length; i += 4) {
    if (
      pixels[i] >= WHITE &&
      pixels[i + 1] >= WHITE &&
      pixels[i + 2] >= WHITE
    ) {
      pixels[i + 3] = 0
    }
  }
  return pixels
}

// The tile at `url` as a PNG Blob with its white transparent, or null if the
// service has no tile there
export async function loadTransparentTile(url, {fetchFn, signal}) {
  const response = await fetchFn(url, {signal})
  if (response.status === 404) return null
  if (!response.ok) throw new HttpError(response.status, url)
  const image = await createImageBitmap(await response.blob())
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  image.close()
  const data = context.getImageData(0, 0, canvas.width, canvas.height)
  makeWhiteTransparent(data.data)
  context.putImageData(data, 0, 0)
  return canvas.convertToBlob({type: 'image/png'})
}
