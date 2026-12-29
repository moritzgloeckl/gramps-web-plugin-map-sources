/*
Draws Web Mercator tiles from a WMTS in another coordinate system. For a
tile, the plugin projects a grid of points across it to the WMTS's system,
picks the tile matrix closest to the tile's resolution, loads the WMTS
tiles under it and samples them pixel by pixel. Between the grid points the
coordinates are interpolated, which is exact enough within a tile.
*/

import {getSystem} from './crs.js'
import {fillTemplate} from './wmts.js'

const EARTH_HALF = 20037508.342789244

// Grid cells per side of a tile
const GRID = 8

// [lon, lat] of a Web Mercator position
export function mercatorToLonLat([x, y]) {
  const lon = (x / EARTH_HALF) * 180
  const lat =
    (Math.atan(Math.exp((y / EARTH_HALF) * Math.PI)) * 360) / Math.PI - 90
  return [lon, lat]
}

// Projected [easting, northing] of the (GRID + 1)² grid points of tile
// z/x/y, row by row from the top left
export function projectTileGrid(z, x, y, toProjected) {
  const size = (2 * EARTH_HALF) / 2 ** z
  const points = []
  for (let j = 0; j <= GRID; j += 1) {
    for (let i = 0; i <= GRID; i += 1) {
      const mx = -EARTH_HALF + (x + i / GRID) * size
      const my = EARTH_HALF - (y + j / GRID) * size
      points.push(toProjected(mercatorToLonLat([mx, my])))
    }
  }
  return points
}

// The coarsest matrix at least about as fine as `resolution`, else the finest
export function chooseMatrix(matrices, resolution) {
  const byResolution = [...matrices].sort((a, b) => b.resolution - a.resolution)
  return (
    byResolution.find(m => m.resolution <= resolution * 1.25) ??
    byResolution[byResolution.length - 1]
  )
}

// The columns and rows of `matrix` covering [minE, minN, maxE, maxN], as
// {col0, col1, row0, row1}, or null if none do
export function tileRange(matrix, [minE, minN, maxE, maxN]) {
  const width = matrix.tileWidth * matrix.resolution
  const height = matrix.tileHeight * matrix.resolution
  const col0 = Math.max(0, Math.floor((minE - matrix.originEasting) / width))
  const col1 = Math.min(
    matrix.matrixWidth - 1,
    Math.floor((maxE - matrix.originEasting) / width),
  )
  const row0 = Math.max(0, Math.floor((matrix.originNorthing - maxN) / height))
  const row1 = Math.min(
    matrix.matrixHeight - 1,
    Math.floor((matrix.originNorthing - minN) / height),
  )
  if (col0 > col1 || row0 > row1) return null
  return {col0, col1, row0, row1}
}

function extent(points) {
  const eastings = points.map(p => p[0])
  const northings = points.map(p => p[1])
  return [
    Math.min(...eastings),
    Math.min(...northings),
    Math.max(...eastings),
    Math.max(...northings),
  ]
}

// The image of one WMTS tile, or null if the WMTS has none there
async function loadImage(url, fetchFn, signal) {
  const response = await fetchFn(url, {signal})
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return createImageBitmap(await response.blob())
}

// The pixels of the WMTS tiles in `range`, side by side
async function loadMosaic(caps, matrix, range, fetchFn, signal) {
  const cols = range.col1 - range.col0 + 1
  const rows = range.row1 - range.row0 + 1
  const canvas = new OffscreenCanvas(
    cols * matrix.tileWidth,
    rows * matrix.tileHeight,
  )
  const context = canvas.getContext('2d')
  const tiles = []
  for (let row = range.row0; row <= range.row1; row += 1) {
    for (let col = range.col0; col <= range.col1; col += 1) {
      tiles.push({row, col})
    }
  }
  const images = await Promise.all(
    tiles.map(({row, col}) =>
      loadImage(fillTemplate(caps, matrix, row, col), fetchFn, signal),
    ),
  )
  if (images.every(image => image === null)) return null
  images.forEach((image, i) => {
    if (!image) return
    const {row, col} = tiles[i]
    context.drawImage(
      image,
      (col - range.col0) * matrix.tileWidth,
      (row - range.row0) * matrix.tileHeight,
    )
    image.close()
  })
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

// Samples the mosaic at each pixel of a size × size tile whose projected
// grid is `points`
export function sampleTile(points, mosaic, origin, resolution, size) {
  const out = new Uint8ClampedArray(size * size * 4)
  const at = (i, j) => points[j * (GRID + 1) + i]
  for (let py = 0; py < size; py += 1) {
    const v = ((py + 0.5) / size) * GRID
    const j = Math.min(GRID - 1, Math.floor(v))
    const fv = v - j
    for (let px = 0; px < size; px += 1) {
      const u = ((px + 0.5) / size) * GRID
      const i = Math.min(GRID - 1, Math.floor(u))
      const fu = u - i
      const [a, b, c, d] = [
        at(i, j),
        at(i + 1, j),
        at(i, j + 1),
        at(i + 1, j + 1),
      ]
      const e =
        (a[0] * (1 - fu) + b[0] * fu) * (1 - fv) +
        (c[0] * (1 - fu) + d[0] * fu) * fv
      const n =
        (a[1] * (1 - fu) + b[1] * fu) * (1 - fv) +
        (c[1] * (1 - fu) + d[1] * fu) * fv
      const sx = Math.floor((e - origin[0]) / resolution)
      const sy = Math.floor((origin[1] - n) / resolution)
      if (sx >= 0 && sy >= 0 && sx < mosaic.width && sy < mosaic.height) {
        const from = (sy * mosaic.width + sx) * 4
        const to = (py * size + px) * 4
        out[to] = mosaic.data[from]
        out[to + 1] = mosaic.data[from + 1]
        out[to + 2] = mosaic.data[from + 2]
        out[to + 3] = mosaic.data[from + 3]
      }
    }
  }
  return out
}

// A loadTile({z, x, y, signal}) for the WMTS layer `caps`, drawing tiles of
// `size` pixels from at most `maxTiles` WMTS tiles each
export function createLoader(
  caps,
  {fetchFn = (...args) => fetch(...args), size = 512, maxTiles = 16} = {},
) {
  const {toProjected} = getSystem(caps.epsg)
  return async ({z, x, y, signal}) => {
    const points = projectTileGrid(z, x, y, toProjected)
    const box = extent(points)
    const resolution = Math.max(box[2] - box[0], box[3] - box[1]) / size
    let matrix = chooseMatrix(caps.matrices, resolution)
    let range = tileRange(matrix, box)
    // Too many WMTS tiles: take coarser matrices until they are few enough
    const coarser = [...caps.matrices]
      .sort((a, b) => a.resolution - b.resolution)
      .filter(m => m.resolution > matrix.resolution)
    while (
      range &&
      (range.col1 - range.col0 + 1) * (range.row1 - range.row0 + 1) >
        maxTiles &&
      coarser.length > 0
    ) {
      matrix = coarser.shift()
      range = tileRange(matrix, box)
    }
    if (!range) return null
    const mosaic = await loadMosaic(caps, matrix, range, fetchFn, signal)
    if (!mosaic) return null
    const origin = [
      matrix.originEasting + range.col0 * matrix.tileWidth * matrix.resolution,
      matrix.originNorthing -
        range.row0 * matrix.tileHeight * matrix.resolution,
    ]
    const pixels = sampleTile(points, mosaic, origin, matrix.resolution, size)
    const canvas = new OffscreenCanvas(size, size)
    canvas
      .getContext('2d')
      .putImageData(new ImageData(pixels, size, size), 0, 0)
    return canvas.convertToBlob({type: 'image/png'})
  }
}

// The zoom at which a tile of `size` pixels is about as fine as the finest
// matrix, at the latitude `lat`
export function maxZoom(caps, lat, size = 512) {
  const finest = Math.min(...caps.matrices.map(m => m.resolution))
  const metresPerTile = 2 * EARTH_HALF * Math.cos((lat * Math.PI) / 180)
  return Math.ceil(Math.log2(metresPerTile / (size * finest)))
}
