// @vitest-environment happy-dom
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {describe, it, expect} from 'vitest'
import {epsgCode, getSystem} from '../src/crs.js'
import {
  fillTemplate,
  isCapabilitiesUrl,
  parseCapabilities,
} from '../src/wmts.js'
import {
  chooseMatrix,
  maxZoom,
  mercatorToLonLat,
  projectTileGrid,
  sampleTile,
  tileRange,
} from '../src/reproject.js'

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

const XML = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'capabilities.xml'),
  'utf8',
)

describe('coordinate systems', () => {
  it.each([
    ['urn:ogc:def:crs:EPSG::31258', 31258],
    ['urn:ogc:def:crs:EPSG:6.18:3:3857', 3857],
    ['EPSG:25833', 25833],
    ['CRS:84', null],
    [undefined, null],
  ])('reads the EPSG code of %s', (name, code) => {
    expect(epsgCode(name)).toBe(code)
  })

  it('projects to Austrian Gauss-Krüger M31', () => {
    const {toProjected, northingFirst} = getSystem(31258)
    const [easting, northing] = toProjected([14.3075, 46.6247])
    // Klagenfurt, Alter Platz
    expect(easting).toBeCloseTo(524661, -1)
    expect(northing).toBeCloseTo(165505, -1)
    expect(northingFirst).toBe(true)
    expect(getSystem(2056)).toBe(null)
  })
})

describe('WMTS capabilities', () => {
  it('tells capabilities URLs from tile URLs', () => {
    expect(
      isCapabilitiesUrl('https://x.org/rtc/default/WMTSCapabilities.xml'),
    ).toBe(true)
    expect(
      isCapabilitiesUrl(
        'https://x.org/wmts?SERVICE=WMTS&REQUEST=GetCapabilities',
      ),
    ).toBe(true)
    expect(isCapabilitiesUrl('https://x.org/{z}/{x}/{y}.png')).toBe(false)
    expect(
      isCapabilitiesUrl(
        'https://x.org/wms?REQUEST=GetMap&BBOX={bbox-epsg-3857}',
      ),
    ).toBe(false)
  })

  it('reads the first layer and its tile matrices, northing first', () => {
    const caps = parseCapabilities(XML)
    expect(caps).toMatchObject({
      style: 'default',
      matrixSet: 'gk_m31',
      epsg: 31258,
      bounds: [12.44, 46.13, 15.39, 47.42],
    })
    expect(caps.matrices).toHaveLength(2)
    expect(caps.matrices[1]).toEqual({
      id: '08',
      resolution: 9449.423660750897 * 0.00028,
      originEasting: -5172500,
      originNorthing: 5001000,
      tileWidth: 512,
      tileHeight: 512,
      matrixWidth: 4300,
      matrixHeight: 3600,
    })
    expect(fillTemplate(caps, caps.matrices[1], 3569, 4205)).toBe(
      'https://tiles.example.org/default/gk_m31/08/3569/4205.jpg',
    )
  })

  it('reads a named layer and prefers a Web Mercator matrix set', () => {
    const caps = parseCapabilities(XML, 'other')
    expect(caps).toMatchObject({
      style: 'plain',
      matrixSet: 'mercator',
      epsg: 3857,
    })
    expect(caps.matrices[0]).toMatchObject({
      originEasting: -20037508.3427892,
      originNorthing: 20037508.3427892,
    })
  })

  it('fails for an unknown layer', () => {
    expect(() => parseCapabilities(XML, 'missing')).toThrow(/no layer missing/)
  })
})

describe('reprojection', () => {
  const caps = parseCapabilities(XML)

  it('converts Web Mercator to degrees', () => {
    const half = 20037508.342789244
    expect(mercatorToLonLat([0, 0])).toEqual([0, 0])
    const [lon, lat] = mercatorToLonLat([half / 2, half])
    expect(lon).toBeCloseTo(90, 9)
    expect(lat).toBeCloseTo(85.0511287798, 8)
    // Klagenfurt
    const y = Math.log(Math.tan(Math.PI / 4 + (46.6247 * Math.PI) / 360))
    const [, back] = mercatorToLonLat([0, (y / Math.PI) * half])
    expect(back).toBeCloseTo(46.6247, 9)
  })

  it('finds the WMTS tile under Klagenfurt', () => {
    const {toProjected} = getSystem(31258)
    // the z17 tile at the Alter Platz
    const [x, y] = tileAt(14.3075, 46.6247, 17)
    const points = projectTileGrid(17, x, y, toProjected)
    expect(points).toHaveLength(81)
    const eastings = points.map(p => p[0])
    const northings = points.map(p => p[1])
    const range = tileRange(caps.matrices[1], [
      Math.min(...eastings),
      Math.min(...northings),
      Math.max(...eastings),
      Math.max(...northings),
    ])
    expect(range.row0).toBe(3569)
    expect(range.col0).toBe(4205)
    expect(range.col1 - range.col0).toBeLessThanOrEqual(1)
  })

  it('chooses the coarsest matrix that is fine enough', () => {
    expect(chooseMatrix(caps.matrices, 10).id).toBe('08')
    expect(chooseMatrix(caps.matrices, 300).id).toBe('00')
    expect(chooseMatrix(caps.matrices, 0.1).id).toBe('08')
  })

  it('returns no range outside the matrix', () => {
    expect(tileRange(caps.matrices[0], [-9e6, -9e6, -8e6, -8e6])).toBe(null)
  })

  it('samples the mosaic through the projected grid', () => {
    // a grid that maps the tile 1:1 onto a 2 × 2 mosaic in metres
    const points = []
    for (let j = 0; j <= 8; j += 1) {
      for (let i = 0; i <= 8; i += 1) points.push([i / 4, 2 - j / 4])
    }
    const mosaic = {
      width: 2,
      height: 2,
      data: new Uint8ClampedArray([
        255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 9, 9, 9, 255,
      ]),
    }
    const out = sampleTile(points, mosaic, [0, 2], 1, 2)
    expect([...out]).toEqual([...mosaic.data])
  })

  it('stops zooming in at the finest matrix', () => {
    // 2.65 m per pixel at most: a 512 px tile at z15 has 1.6
    expect(maxZoom(caps, 46.8)).toBe(15)
  })
})
