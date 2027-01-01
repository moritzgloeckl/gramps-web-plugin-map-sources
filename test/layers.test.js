// @vitest-environment happy-dom
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {describe, it, expect, vi, afterEach} from 'vitest'
import {toMapLayer} from '../src/layers.js'
import {fillTileUrl, makeWhiteTransparent} from '../src/tiles.js'

const XYZ = 'https://tiles.example.org/{z}/{x}/{y}.png'
const CAPS = 'https://maps.example.org/WMTSCapabilities.xml'

const capabilities = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'capabilities.xml'),
  'utf8',
)

// The z/x/y tile at [lon, lat]
const tileAt = (lon, lat, z) => {
  const n = 2 ** z
  const rad = (lat * Math.PI) / 180
  return [
    Math.floor(((lon + 180) / 360) * n),
    Math.floor(
      ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
    ),
  ]
}

const map = fields => ({
  id: 'map-a',
  title: 'Cadastre',
  url: XYZ,
  attribution: 'State',
  transparentWhite: false,
  ...fields,
})

describe('toMapLayer', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('passes a tile URL on', () => {
    expect(toMapLayer(map({bounds: [13, 46, 16, 48]}))).toEqual({
      name: 'map-a',
      title: 'Cadastre',
      attribution: 'State',
      bounds: [13, 46, 16, 48],
      url: XYZ,
    })
  })

  it('loads the tiles itself to make white transparent', () => {
    const layer = toMapLayer(map({transparentWhite: true}))
    expect(layer).not.toHaveProperty('url')
    expect(typeof layer.loadTile).toBe('function')
  })

  it('reads the capabilities of a WMTS only with the first tile', async () => {
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return {}
        }
      },
    )
    // the WMTS has no tiles here
    const fetchFn = vi.fn(async url =>
      url === CAPS
        ? new Response(capabilities)
        : new Response('', {status: 404}),
    )
    const layer = toMapLayer(map({url: CAPS}), {fetchFn})
    expect(layer).not.toHaveProperty('url')
    expect(fetchFn).not.toHaveBeenCalled()
    // Klagenfurt
    const [x, y] = tileAt(14.3075, 46.6247, 15)
    await expect(layer.loadTile({z: 15, x, y})).resolves.toBe(null)
    await expect(layer.loadTile({z: 15, x: x + 1, y})).resolves.toBe(null)
    const urls = fetchFn.mock.calls.map(([url]) => url)
    expect(urls.filter(url => url === CAPS)).toHaveLength(1)
    expect(urls.length).toBeGreaterThan(2)
  })

  it('fails the tiles of a WMTS whose capabilities fail', async () => {
    const fetchFn = vi.fn(async () => new Response('', {status: 503}))
    const layer = toMapLayer(map({url: `${CAPS}#cadastre`}), {fetchFn})
    await expect(layer.loadTile({z: 10, x: 0, y: 0})).rejects.toThrow(/503/)
    await expect(layer.loadTile({z: 10, x: 1, y: 0})).rejects.toThrow(/503/)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })
})

describe('tiles', () => {
  it('fills in z, x, y, the quadkey and the bounding box', () => {
    expect(fillTileUrl(XYZ, 3, 4, 5)).toBe(
      'https://tiles.example.org/3/4/5.png',
    )
    expect(fillTileUrl('https://b.example/{quadkey}.jpg', 3, 3, 5)).toBe(
      'https://b.example/213.jpg',
    )
    expect(
      fillTileUrl('https://w.example/?bbox={bbox-epsg-3857}', 1, 1, 0),
    ).toBe('https://w.example/?bbox=0,0,20037508.342789244,20037508.342789244')
  })

  it('makes white transparent and keeps paper and ink', () => {
    const pixels = new Uint8ClampedArray([
      255, 255, 255, 255, 250, 246, 248, 255, 238, 228, 200, 255, 20, 20, 20,
      255,
    ])
    expect([...makeWhiteTransparent(pixels)]).toEqual([
      255, 255, 255, 0, 250, 246, 248, 0, 238, 228, 200, 255, 20, 20, 20, 255,
    ])
  })
})
