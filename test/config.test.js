import {describe, it, expect} from 'vitest'
import {
  checkLayer,
  formatBounds,
  getLayers,
  newLayerId,
  parseBounds,
} from '../src/config.js'

const XYZ = 'https://tiles.example.org/{z}/{x}/{y}.png'
const CAPS = 'https://maps.example.org/WMTSCapabilities.xml#cadastre'

const map = fields => ({id: 'map-a', title: 'Cadastre', url: XYZ, ...fields})

describe('getLayers', () => {
  it('tidies up the valid layers', () => {
    expect(
      getLayers({
        layers: [
          map({
            title: ' Cadastre ',
            url: ` ${CAPS} `,
            attribution: ' State ',
            bounds: [13, 46, 16, 48],
            transparentWhite: true,
          }),
          map({id: 'map-b', attribution: 5}),
        ],
      }),
    ).toEqual([
      {
        id: 'map-a',
        title: 'Cadastre',
        url: CAPS,
        attribution: 'State',
        bounds: [13, 46, 16, 48],
        transparentWhite: true,
      },
      {
        id: 'map-b',
        title: 'Cadastre',
        url: XYZ,
        attribution: '',
        transparentWhite: false,
      },
    ])
  })

  it('leaves out invalid layers and taken ids', () => {
    const layers = getLayers({
      layers: [
        map(),
        map(),
        map({id: 'Map B'}),
        map({id: 'map-c', title: ''}),
        map({id: 'map-d', url: 'https://tiles.example.org/map.png'}),
        map({id: 'map-e', bounds: [16, 46, 13, 48]}),
        null,
      ],
    })
    expect(layers.map(layer => layer.id)).toEqual(['map-a'])
  })

  it('has no layers without a configuration', () => {
    expect(getLayers({})).toEqual([])
    expect(getLayers(undefined)).toEqual([])
    expect(getLayers({layers: 'x'})).toEqual([])
  })
})

describe('checkLayer', () => {
  it('names the invalid fields', () => {
    expect(checkLayer(map())).toEqual({})
    expect(
      Object.keys(checkLayer({title: '', url: 'x', bounds: null})),
    ).toEqual(['title', 'url', 'bounds'])
  })
})

describe('bounds as typed', () => {
  it('reads west, south, east and north', () => {
    expect(parseBounds(' 13.5, 46.6,16.2 ,47.9 ')).toEqual([
      13.5, 46.6, 16.2, 47.9,
    ])
    expect(parseBounds('')).toBe(undefined)
    expect(parseBounds('13, 46, 16')).toBe(null)
    expect(parseBounds('16, 46, 13, 48')).toBe(null)
    expect(parseBounds('13, 46, 200, 48')).toBe(null)
    expect(formatBounds([13.5, 46.6, 16.2, 47.9])).toBe(
      '13.5, 46.6, 16.2, 47.9',
    )
    expect(formatBounds(undefined)).toBe('')
  })
})

describe('newLayerId', () => {
  it('makes a valid id that is not taken', () => {
    const id = newLayerId([{id: 'map-a'}])
    expect(id).toMatch(/^map-[a-z0-9]+$/)
    expect(id).not.toBe('map-a')
  })
})
