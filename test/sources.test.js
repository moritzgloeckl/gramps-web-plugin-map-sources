// @vitest-environment happy-dom
import {readFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {describe, it, expect, vi} from 'vitest'
import {
  DEFAULT_OPACITY,
  parseBounds,
  sourceToMap,
  sourcesToMaps,
  sourcesUrl,
} from '../src/sources.js'
import {buildLayers} from '../src/layers.js'
import {register} from '../src/plugin.js'

const TILES =
  'https://maps.example.org/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image'

const CAPABILITIES = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'capabilities.xml'),
  'utf8',
)

const BORDER = {
  type: 'Polygon',
  coordinates: [
    [
      [13, 46],
      [15, 46],
      [15, 47],
      [13, 46],
    ],
  ],
}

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

const withMedia = (media, overrides = {}) =>
  source({extended: {media}, ...overrides})

describe('the sources URL', () => {
  it('asks for sources with a map:tiles attribute and their media', () => {
    const url = new URL(sourcesUrl(), 'https://tree.example.org')
    expect(url.pathname).toBe('/api/sources/')
    expect(JSON.parse(url.searchParams.get('rules'))).toEqual({
      rules: [{name: 'HasAttribute', values: ['map:tiles', '.*'], regex: true}],
    })
    expect(url.searchParams.get('keys').split(',')).toEqual(
      expect.arrayContaining(['attribute_list', 'media_list', 'extended']),
    )
    expect(url.searchParams.get('extend')).toBe('media_list')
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
    },
  )
})

describe('sourceToMap', () => {
  it('reads the map of a source with map:tiles', () => {
    expect(sourceToMap(source())).toEqual({
      name: 'S1',
      title: 'Franziszeischer Kataster Steiermark',
      opacity: DEFAULT_OPACITY,
      tiles: TILES,
      attribution: 'Land Steiermark, CC BY 4.0',
      bounds: [13.54, 46.58, 16.23, 47.82],
    })
  })

  it('takes the first GeoJSON file among the media as the clip', () => {
    const geojson = {
      handle: 'M2',
      mime: 'application/json',
      path: 'ktn.geojson',
    }
    const map = sourceToMap(
      withMedia([{handle: 'M1', mime: 'image/jpeg', path: 'a.jpg'}, geojson]),
    )
    expect(map.clipMedia).toBe(geojson)
    expect(
      sourceToMap(withMedia([{handle: 'M3', mime: 'application/geo+json'}]))
        .clipMedia.handle,
    ).toBe('M3')
    expect(sourceToMap(source())).not.toHaveProperty('clipMedia')
  })

  it('leaves out invalid bounds', () => {
    const map = sourceToMap(
      source({attribute_list: [{type: 'map:tiles', value: TILES}]}),
    )
    expect(map).not.toHaveProperty('bounds')
  })

  it('credits the title without author and publication info', () => {
    const map = sourceToMap(source({author: '', pubinfo: ' '}))
    expect(map.attribution).toBe('Franziszeischer Kataster Steiermark')
  })

  it('names an untitled source by its ID', () => {
    expect(sourceToMap(source({title: ''})).title).toBe('S0001')
  })

  it('returns null without map:tiles', () => {
    expect(sourceToMap(source({attribute_list: []}))).toBe(null)
    expect(
      sourceToMap(source({attribute_list: [{type: 'map:tiles', value: '  '}]})),
    ).toBe(null)
  })
})

describe('sourcesToMaps', () => {
  it('sorts the maps by title and skips sources without tiles', () => {
    const maps = sourcesToMaps([
      source({handle: 'S2', title: 'Urmappe Oberösterreich'}),
      source({handle: 'S3', attribute_list: []}),
      source(),
    ])
    expect(maps.map(map => map.name)).toEqual(['S1', 'S2'])
  })

  it('handles a missing list', () => {
    expect(sourcesToMaps(undefined)).toEqual([])
  })
})

describe('buildLayers', () => {
  const capabilitiesSource = (url, overrides = {}) =>
    source({
      attribute_list: [{type: 'map:tiles', value: url}],
      ...overrides,
    })

  it('passes a URL template on', async () => {
    const [layer] = await buildLayers([source()], {apiGet: vi.fn()})
    expect(layer).toMatchObject({name: 'S1', url: TILES})
    expect(layer).not.toHaveProperty('clipMedia')
  })

  it('loads the clip polygon once per file version', async () => {
    const apiGet = vi.fn(async () => ({data: BORDER}))
    const media = [{handle: 'M1', checksum: 'c1', path: 'b.geojson'}]
    const [first] = await buildLayers([withMedia(media)], {apiGet})
    const [second] = await buildLayers([withMedia(media)], {apiGet})
    expect(apiGet).toHaveBeenCalledTimes(1)
    expect(apiGet).toHaveBeenCalledWith('/api/media/M1/file')
    expect(first.clip).toEqual(BORDER)
    expect(second.clip).toBe(first.clip)
  })

  it('shows the map unclipped if the polygon fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const media = [{handle: 'M9', checksum: 'x', path: 'b.geojson'}]
    const [layer] = await buildLayers([withMedia(media)], {
      apiGet: async () => ({error: 'Not found'}),
    })
    expect(layer.url).toBe(TILES)
    expect(layer).not.toHaveProperty('clip')
  })

  it('reprojects a WMTS, keeping its loader between calls', async () => {
    const url = 'https://wmts.example.org/WMTSCapabilities.xml'
    const fetchFn = vi.fn(async () => new Response(CAPABILITIES))
    const [first] = await buildLayers([capabilitiesSource(url)], {
      apiGet: vi.fn(),
      fetchFn,
    })
    const [second] = await buildLayers(
      [capabilitiesSource(url, {title: 'Renamed'})],
      {apiGet: vi.fn(), fetchFn},
    )
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(first).toMatchObject({tileSize: 512, maxzoom: 15})
    expect(first).not.toHaveProperty('url')
    expect(typeof first.loadTile).toBe('function')
    expect(second.loadTile).toBe(first.loadTile)
    expect(second.title).toBe('Renamed')
    // the layer's bounds come from the WMTS without map:bounds
    expect(first.bounds).toEqual([12.44, 46.13, 15.39, 47.42])
  })

  it('gives a WMTS that cannot be read tiles that fail', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const url = 'https://down.example.org/WMTSCapabilities.xml'
    const [layer] = await buildLayers([capabilitiesSource(url)], {
      apiGet: vi.fn(),
      fetchFn: async () => new Response('', {status: 503}),
    })
    await expect(layer.loadTile({z: 1, x: 0, y: 0})).rejects.toThrow(/503/)
  })
})

describe('register', () => {
  it('registers map layers built from the API response', async () => {
    let getLayers
    await register({
      apiVersion: '1.1',
      registerMapLayers: fn => (getLayers = fn),
    })
    const apiGet = vi.fn(async () => ({data: [source()]}))
    const layers = await getLayers({apiGet})
    expect(apiGet).toHaveBeenCalledWith(sourcesUrl())
    expect(layers.map(layer => layer.name)).toEqual(['S1'])
  })

  it('says so in a Gramps Web without map layers', async () => {
    await expect(register({apiVersion: '1.0'})).rejects.toThrow(
      /needs a Gramps Web with map layers/,
    )
  })

  it('fails when the API does', async () => {
    let getLayers
    await register({
      apiVersion: '1.1',
      registerMapLayers: fn => (getLayers = fn),
    })
    await expect(
      getLayers({apiGet: async () => ({error: 'Forbidden'})}),
    ).rejects.toThrow('Forbidden')
  })
})
