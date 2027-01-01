/*
The plugin's page, where owners add, change and remove maps. Changes show
on the map after a reload, since Gramps Web takes the map layers when the
plugin loads. After saving, the page checks that each map's service gives
a tile.
*/

import {LitElement, css, html} from 'lit'
import {GrampsjsPluginMixin} from '@gramps-web/plugin-sdk'
import {checkMap} from './check.js'
import {
  checkLayer,
  formatBounds,
  getLayers,
  newLayerId,
  parseBounds,
} from './config.js'

let host = null

// Called by register(host)
export function connectHost(value) {
  host = value
}

// A map as the form edits it, with the bounds as typed
const toDraft = layer => ({...layer, boundsText: formatBounds(layer.bounds)})

// A map of the form as the configuration keeps it
export function toLayer({boundsText, ...draft}) {
  const bounds = parseBounds(boundsText)
  return {
    id: draft.id,
    title: draft.title.trim(),
    url: draft.url.trim(),
    attribution: draft.attribution.trim(),
    // invalid bounds are null, which checkLayer reports
    ...(bounds === undefined ? {} : {bounds}),
    transparentWhite: draft.transparentWhite,
  }
}

const hasErrors = layer => Object.keys(checkLayer(layer)).length > 0

export class MapSourcesSettings extends GrampsjsPluginMixin(LitElement) {
  static get properties() {
    return {
      active: {type: Boolean},
      _drafts: {state: true},
      _saving: {state: true},
      _saved: {state: true},
      _error: {state: true},
      _showErrors: {state: true},
      _checks: {state: true},
    }
  }

  static get styles() {
    return css`
      :host {
        display: block;
        max-width: 48em;
        padding: 8px 24px 32px;
      }

      .map {
        display: grid;
        gap: 8px;
        margin: 16px 0;
        padding: 16px;
        border: 1px solid var(--md-sys-color-outline-variant);
        border-radius: 12px;
      }

      md-filled-text-field {
        width: 100%;
      }

      label {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .remove,
      .actions {
        display: flex;
        gap: 8px;
      }

      .remove {
        justify-content: flex-end;
      }

      .note {
        color: var(--md-sys-color-on-surface-variant);
      }

      .error {
        color: var(--md-sys-color-error);
      }
    `
  }

  constructor() {
    super()
    this.active = false
    this._drafts = null
    // The maps as last saved, as JSON, to tell whether the form has changes
    this._savedLayers = ''
    this._saving = false
    this._saved = false
    this._error = ''
    this._showErrors = false
    // The check of each saved map by id: 'checking', null if a tile loaded,
    // or why not, see checkMap
    this._checks = {}
  }

  willUpdate() {
    if (this._drafts === null && host) {
      const layers = getLayers(host.getTreeConfig())
      this._drafts = layers.map(toDraft)
      this._savedLayers = JSON.stringify(layers)
    }
  }

  get _changed() {
    return JSON.stringify(this._drafts.map(toLayer)) !== this._savedLayers
  }

  render() {
    if (this._drafts === null) return ''
    const canEdit = Boolean(this.appState?.permissions?.canEditTree)
    return html`
      <p>
        ${this._(
          'Maps from map services, such as historical cadastral maps, that the map shows as layers under "External".',
        )}
      </p>
      <p class="note">
        ${this._(
          'Check the terms of a map service before you add it. Whether you may use it can depend on who uses this tree and how.',
        )}
      </p>
      ${
        canEdit
          ? ''
          : html`<p class="note">
              ${this._('Only owners of the tree can change the maps.')}
            </p>`
      }
      ${
        this._drafts.length === 0
          ? html`<p>${this._('No maps yet.')}</p>`
          : this._drafts.map((draft, i) => this._renderMap(draft, i, canEdit))
      }
      ${canEdit ? this._renderActions() : ''}
    `
  }

  _renderMap(draft, index, canEdit) {
    const errors = this._showErrors ? checkLayer(toLayer(draft)) : {}
    const field = (name, label, supportingText, error) => html`
      <md-filled-text-field
        label="${this._(label)}"
        supporting-text="${supportingText ? this._(supportingText) : ''}"
        .value="${draft[name]}"
        ?error="${Boolean(error)}"
        error-text="${error ? this._(error) : ''}"
        ?disabled="${!canEdit}"
        @input="${e => this._change(index, {[name]: e.target.value})}"
      ></md-filled-text-field>
    `
    return html`
      <div class="map">
        ${field('title', 'Title', '', errors.title)}
        ${field(
          'url',
          'URL',
          'A tile URL with {z}/{x}/{y}, {quadkey} or {bbox-epsg-3857}, or the URL of WMTS capabilities',
          errors.url,
        )}
        ${field(
          'attribution',
          'Attribution',
          'Shown on the map, e.g. the provider and the licence',
        )}
        ${field(
          'boundsText',
          'Area (optional)',
          'West, south, east and north in degrees, e.g. 13.5, 46.6, 16.2, 47.9',
          errors.bounds,
        )}
        <label>
          <md-checkbox
            ?checked="${draft.transparentWhite}"
            ?disabled="${!canEdit}"
            @change="${e =>
              this._change(index, {transparentWhite: e.target.checked})}"
          ></md-checkbox>
          ${this._(
            'Make white transparent, for a service that fills the area around its map with white',
          )}
        </label>
        ${this._renderCheck(this._checks[draft.id])}
        ${
          canEdit
            ? html`<div class="remove">
                <md-text-button @click="${() => this._remove(index)}">
                  ${this._('Remove')}
                </md-text-button>
              </div>`
            : ''
        }
      </div>
    `
  }

  _renderCheck(check) {
    if (check === undefined) return ''
    if (check === 'checking') {
      return html`<p class="note">${this._('Checking the map service…')}</p>`
    }
    if (check === null) {
      return html`<p class="note">${this._('A tile of this map loaded.')}</p>`
    }
    return html`<p class="error">
      ${this._('This map may stay empty: %s', this._(...check))}
    </p>`
  }

  _renderActions() {
    return html`
      <div class="actions">
        <md-outlined-button @click="${this._add}">
          ${this._('Add map')}
        </md-outlined-button>
        <md-filled-button
          ?disabled="${!this._changed || this._saving}"
          @click="${this._save}"
        >
          ${this._('Save')}
        </md-filled-button>
      </div>
      ${
        this._saved
          ? html`<p>
              ${this._('Saved. Reload the page to see the changes on the map.')}
              <md-text-button @click="${() => window.location.reload()}">
                ${this._('Reload')}
              </md-text-button>
            </p>`
          : ''
      }
      ${this._error ? html`<p class="error">${this._error}</p>` : ''}
    `
  }

  _change(index, fields) {
    const {[this._drafts[index].id]: _, ...checks} = this._checks
    this._checks = checks
    this._drafts = this._drafts.map((draft, i) =>
      i === index ? {...draft, ...fields} : draft,
    )
    this._saved = false
  }

  _add() {
    this._drafts = [
      ...this._drafts,
      {
        id: newLayerId(this._drafts),
        title: '',
        url: '',
        attribution: '',
        boundsText: '',
        transparentWhite: false,
      },
    ]
    // a new map is not wrong before it is filled in
    this._showErrors = false
    this._saved = false
  }

  _remove(index) {
    this._drafts = this._drafts.filter((_, i) => i !== index)
    this._saved = false
  }

  async _save() {
    const layers = this._drafts.map(toLayer)
    if (layers.some(hasErrors)) {
      this._showErrors = true
      return
    }
    this._saving = true
    this._error = ''
    const {error} = await host.setTreeConfig({...host.getTreeConfig(), layers})
    this._saving = false
    if (error) {
      this._error = error
      return
    }
    this._savedLayers = JSON.stringify(layers)
    this._saved = true
    await this._check(layers)
  }

  async _check(layers) {
    this._checks = Object.fromEntries(layers.map(({id}) => [id, 'checking']))
    await Promise.all(
      layers.map(async layer => {
        const check = await checkMap(layer)
        // unless the map was changed meanwhile
        if (this._checks[layer.id] === 'checking') {
          this._checks = {...this._checks, [layer.id]: check}
        }
      }),
    )
  }
}

window.customElements.define('map-sources-settings', MapSourcesSettings)
