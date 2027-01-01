// @vitest-environment happy-dom
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest'
import {checkMap, middleTile} from '../src/check.js'

const XYZ = 'https://tiles.example.org/{z}/{x}/{y}.png'
const CAPS = 'https://maps.example.org/WMTSCapabilities.xml'

const capabilities = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'capabilities.xml'),
  'utf8',
)

const map = fields => ({
  id: 'map-a',
  title: 'Cadastre',
  url: XYZ,
  attribution: '',
  bounds: [13, 46, 16, 48],
  transparentWhite: false,
  ...fields,
})

const answer = (body, init) => vi.fn(async () => new Response(body, init))

beforeEach(() => {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async blob => {
      if (!blob.type.startsWith('image/')) {
        throw new DOMException('Not an image', 'InvalidStateError')
      }
      return {close() {}}
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('middleTile', () => {
  it('takes the tile in the middle of the area', () => {
    // Graz
    expect(middleTile([15.3, 47, 15.6, 47.1])).toEqual({
      z: 12,
      x: 2223,
      y: 1439,
    })
    expect(middleTile(undefined)).toEqual({z: 0, x: 0, y: 0})
  })
})

describe('checkMap', () => {
  it('is fine with a tile that loads', async () => {
    const fetchFn = answer('png', {headers: {'Content-Type': 'image/png'}})
    expect(await checkMap(map(), {fetchFn})).toBe(null)
    expect(fetchFn.mock.calls[0][0]).toBe(
      'https://tiles.example.org/12/2212/1440.png',
    )
  })

  it('says why a tile does not load', async () => {
    expect(await checkMap(map(), {fetchFn: answer('', {status: 400})})).toEqual(
      ['The map service answered with an error (HTTP %s).', 400],
    )
    const xml = answer('<ServiceException/>', {
      headers: {'Content-Type': 'text/xml'},
    })
    expect(await checkMap(map(), {fetchFn: xml})).toEqual([
      'The map service did not answer with an image.',
    ])
    const blocked = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect((await checkMap(map(), {fetchFn: blocked}))[0]).toMatch(/CORS/)
    const silent = vi.fn(
      (_, {signal}) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    expect(await checkMap(map(), {fetchFn: silent, timeout: 0.01})).toEqual([
      'The map service did not answer within %s seconds.',
      0.01,
    ])
  })

  it('checks a WMTS in the area of its capabilities', async () => {
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return {}
        }
      },
    )
    // the WMTS has no tiles there
    const fetchFn = vi.fn(async url =>
      url === CAPS
        ? new Response(capabilities)
        : new Response('', {status: 404}),
    )
    expect(
      await checkMap(map({url: CAPS, bounds: undefined}), {fetchFn}),
    ).toEqual(['The map service has no map in the middle of the area.'])
    expect(fetchFn.mock.calls.length).toBeGreaterThan(1)
    expect(await checkMap(map({url: `${CAPS}#missing`}), {fetchFn})).toEqual([
      'The WMTS has no layer missing',
    ])
    expect(
      await checkMap(map({url: CAPS}), {fetchFn: answer('', {status: 503})}),
    ).toEqual(['The map service answered with an error (HTTP %s).', 503])
  })
})
