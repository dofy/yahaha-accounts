import { bindPicker } from '/picker.js'

// Keep the native control as the form value and a fallback without JavaScript.
const form = document.querySelector('.filters')
const select = form.elements.namedItem('status')
const picker = form.querySelector('.picker')
const button = picker.querySelector('.pick-trigger')

function sync() {
  button.querySelector('.pick-text').textContent = select.selectedOptions[0].textContent
  for (const option of picker.querySelectorAll('[role="option"]'))
    option.setAttribute('aria-selected', String(option.dataset.value === select.value))
}

bindPicker(button, (value) => {
  select.value = value
  sync()
})
select.closest('label').hidden = true
picker.hidden = false
sync()
window.addEventListener('pageshow', sync)
