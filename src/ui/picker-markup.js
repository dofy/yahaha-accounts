import { icon } from '../icons.js'

// Labels and values come from the app's fixed option lists.
export function picker(key, label, options, selected) {
  const list = 'pick-' + key
  const preference = selected === undefined
  const current = options.find(([value]) => value === selected)
  return `<div class="picker"${preference ? '' : ' hidden'}>
    <button type="button" class="pick-trigger" role="combobox" aria-expanded="false"
      aria-controls="${list}" aria-label="${label}" aria-haspopup="listbox"${preference ? ` data-preference="${key}"` : ''}>
      ${icon(key)}<span class="pick-text">${current?.[1] ?? ''}</span>
      <span class="pick-chevron">${icon('down')}</span>
    </button>
    <div id="${list}" class="pick-menu" role="listbox" aria-label="${label}" popover="manual" hidden>
    ${options.map(([value, name]) =>
      `<div role="option" id="${list}-${value}" data-value="${value}" aria-selected="${value === selected}">
        <span class="pick-text">${name}</span><span class="pick-check">${icon('check')}</span>
      </div>`).join('')}
    </div>
  </div>`
}
