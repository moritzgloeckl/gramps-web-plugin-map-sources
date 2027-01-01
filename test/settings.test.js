// @vitest-environment happy-dom
import {describe, it, expect, vi, beforeEach} from 'vitest'
import {connectHost, toLayer} from '../src/settings.js'

const XYZ = 'https://tiles.example.org/{z}/{x}/{y}.png'

const SAVED = {
  id: 'map-a',
  title: 'Cadastre',
  url: XYZ,
  attribution: 'State',
  bounds: [13, 46, 16, 48],
  transparentWhite: false,
}

let config
let host

beforeEach(() => {
  config = {other: 1, layers: [SAVED]}
  host = {
    getTreeConfig: () => structuredClone(config),
    setTreeConfig: vi.fn(async value => {
      config = value
      return {data: value}
    }),
  }
  connectHost(host)
})

async function makePage({canEditTree = true} = {}) {
  const page = document.createElement('map-sources-settings')
  page.appState = {i18n: {lang: 'en', strings: {}}, permissions: {canEditTree}}
  document.body.append(page)
  await page.updateComplete
  return page
}

describe('the settings page', () => {
  it('shows the saved maps', async () => {
    const page = await makePage()
    expect(page._drafts).toEqual([{...SAVED, boundsText: '13, 46, 16, 48'}])
    expect(page._changed).toBe(false)
    expect(
      page.shadowRoot.querySelectorAll('md-filled-text-field'),
    ).toHaveLength(4)
  })

  it('saves added and changed maps, keeping the rest of the configuration', async () => {
    const page = await makePage()
    page._change(0, {title: 'Kataster', boundsText: ''})
    page._add()
    const added = page._drafts[1]
    page._change(1, {title: 'New', url: XYZ, transparentWhite: true})
    expect(page._changed).toBe(true)
    await page._save()
    expect(host.setTreeConfig).toHaveBeenCalledWith({
      other: 1,
      layers: [
        {
          id: 'map-a',
          title: 'Kataster',
          url: XYZ,
          attribution: 'State',
          transparentWhite: false,
        },
        {
          id: added.id,
          title: 'New',
          url: XYZ,
          attribution: '',
          transparentWhite: true,
        },
      ],
    })
    expect(page._saved).toBe(true)
    expect(page._changed).toBe(false)
  })

  it('does not save invalid maps', async () => {
    const page = await makePage()
    page._add()
    await page._save()
    expect(host.setTreeConfig).not.toHaveBeenCalled()
    expect(page._showErrors).toBe(true)
    // until another map is added
    page._add()
    expect(page._showErrors).toBe(false)
  })

  it('shows an error when saving fails', async () => {
    host.setTreeConfig.mockResolvedValueOnce({error: 'Too large'})
    const page = await makePage()
    page._remove(0)
    await page._save()
    expect(page._error).toBe('Too large')
    expect(page._saved).toBe(false)
  })

  it('lets only owners change the maps', async () => {
    const page = await makePage({canEditTree: false})
    const fields = page.shadowRoot.querySelectorAll('md-filled-text-field')
    expect([...fields].every(field => field.hasAttribute('disabled'))).toBe(
      true,
    )
    expect(page.shadowRoot.querySelector('md-filled-button')).toBe(null)
  })
})

describe('toLayer', () => {
  it('reads the bounds as typed, marking invalid ones', () => {
    const draft = {...SAVED, boundsText: 'x'}
    expect(toLayer(draft).bounds).toBe(null)
    expect(toLayer({...draft, boundsText: ' '})).not.toHaveProperty('bounds')
  })
})
