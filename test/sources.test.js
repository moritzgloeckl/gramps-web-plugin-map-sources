import {describe, it, expect, vi} from 'vitest'
import {
  DEFAULT_OPACITY,
  parseBounds,
  sourceToLayer,
  sourcesToLayers,
  sourcesUrl,
} from '../src/sources.js'
import {register} from '../src/plugin.js'

const TILES =
  'https://maps.example.org/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image'

const source = (overrides = {}) => ({
  handle: 'S1',
  gramps_id: 'S0001',
  title: 'Franziszeischer Kataster Steiermark',
  author: 'Land Steiermark',
  pubinfo: 'CC BY 4.0',
  attribute_list: [
    {type: 'map:tiles', value: ` ${TILES} `},
    {type: 'map:bounds', value: '[[47.82, 13.54], [46.58, 16.23]]'},
  ],
  ...overrides,
})

describe('the sources URL', () => {
  it('asks for sources with a map:tiles attribute', () => {
    const url = new URL(sourcesUrl(), 'https://tree.example.org')
    expect(url.pathname).toBe('/api/sources/')
    expect(JSON.parse(url.searchParams.get('rules'))).toEqual({
      rules: [{name: 'HasAttribute', values: ['map:tiles', '.*'], regex: true}],
    })
    expect(url.searchParams.get('keys').split(',')).toContain('attribute_list')
  })
})

describe('parseBounds', () => {
  it('reads the corners in any order', () => {
    expect(parseBounds('[[47.82, 13.54], [46.58, 16.23]]')).toEqual([
      13.54, 46.58, 16.23, 47.82,
    ])
    expect(parseBounds('[[46.58, 16.23], [47.82, 13.54]]')).toEqual([
      13.54, 46.58, 16.23, 47.82,
    ])
  })

  it.each(['', 'nonsense', '[1, 2]', '[[1, 2], [3]]', '[["1", 2], [3, 4]]'])(
    'ignores %j',
    value => {
      expect(parseBounds(value)).toBe(undefined)
    }
  )
})

describe('sourceToLayer', () => {
  it('makes a layer of a source with map:tiles', () => {
    expect(sourceToLayer(source())).toEqual({
      name: 'S1',
      title: 'Franziszeischer Kataster Steiermark',
      opacity: DEFAULT_OPACITY,
      url: TILES,
      attribution: 'Land Steiermark, CC BY 4.0',
      bounds: [13.54, 46.58, 16.23, 47.82],
    })
  })

  it('leaves out invalid bounds', () => {
    const layer = sourceToLayer(
      source({attribute_list: [{type: 'map:tiles', value: TILES}]})
    )
    expect(layer).not.toHaveProperty('bounds')
  })

  it('credits the title without author and publication info', () => {
    const layer = sourceToLayer(source({author: '', pubinfo: ' '}))
    expect(layer.attribution).toBe('Franziszeischer Kataster Steiermark')
  })

  it('names an untitled source by its ID', () => {
    expect(sourceToLayer(source({title: ''})).title).toBe('S0001')
  })

  it('returns null without map:tiles', () => {
    expect(sourceToLayer(source({attribute_list: []}))).toBe(null)
    expect(
      sourceToLayer(
        source({attribute_list: [{type: 'map:tiles', value: '  '}]})
      )
    ).toBe(null)
  })
})

describe('sourcesToLayers', () => {
  it('sorts the layers by title and skips sources without tiles', () => {
    const layers = sourcesToLayers([
      source({handle: 'S2', title: 'Urmappe Oberösterreich'}),
      source({handle: 'S3', attribute_list: []}),
      source(),
    ])
    expect(layers.map(layer => layer.name)).toEqual(['S1', 'S2'])
  })

  it('handles a missing list', () => {
    expect(sourcesToLayers(undefined)).toEqual([])
  })
})

describe('register', () => {
  it('registers map layers built from the API response', async () => {
    let getLayers
    await register({registerMapLayers: fn => (getLayers = fn)})
    const apiGet = vi.fn(async () => ({data: [source()]}))
    const layers = await getLayers({apiGet})
    expect(apiGet).toHaveBeenCalledWith(sourcesUrl())
    expect(layers.map(layer => layer.name)).toEqual(['S1'])
  })

  it('fails when the API does', async () => {
    let getLayers
    await register({registerMapLayers: fn => (getLayers = fn)})
    await expect(
      getLayers({apiGet: async () => ({error: 'Forbidden'})})
    ).rejects.toThrow('Forbidden')
  })
})
