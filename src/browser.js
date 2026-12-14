import { bindPicker } from '/picker.js'
import { nickname } from '/names.js'

const form = document.querySelector('form')
const output = form.querySelector('output')
const view = form.dataset.view
const oauth = new URLSearchParams(location.search)
const byId = (id) => document.getElementById(id)
const freshCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')

let mode = 'login'
let recovery = ''
let backingUp = false
let reviewed = false
let pending = false
let copied = false
let lastMessage = ''

// Capture static labels before the user interacts. Never translate form values.
const translate = (text) =>
  document.documentElement.lang === 'en' && Object.hasOwn(english, text)
    ? english[text]
    : text
const labels = []
const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
while (nodes.nextNode()) {
  const node = nodes.currentNode
  if (node.parentElement.closest('[translate="no"]')) continue
  const source = node.data.trim()
  if (Object.hasOwn(english, source))
    labels.push(() => {
      node.data = translate(source)
    })
}
for (const el of document.querySelectorAll('[placeholder], [aria-label], [title]')) {
  for (const attr of ['placeholder', 'aria-label', 'title']) {
    if (el.id === 'code' || !el.hasAttribute(attr)) continue
    const source = el.getAttribute(attr)
    labels.push(() => el.setAttribute(attr, translate(source)))
  }
}
function updateLanguage() {
  labels.forEach((render) => render())
  for (const button of controls) {
    const current = document.documentElement.dataset[button.dataset.preference]
    const menu = byId(button.getAttribute('aria-controls'))
    for (const item of menu.querySelectorAll('[role="option"]')) {
      const selected = item.dataset.value === current
      item.setAttribute('aria-selected', String(selected))
      if (selected)
        button.querySelector('.pick-text').textContent =
          item.querySelector('.pick-text').textContent
    }
  }
  const login = mode === 'login',
    reset = mode === 'recover'
  const heading = {
    consent: '授权登录',
    account: '已登录',
    edit: '编辑资料',
    login: backingUp ? '保存恢复码' : login ? '登录' : reset ? '重设密码' : '注册',
  }[view]
  document.title = translate(heading) + ' · Yahaha ' + translate('账号中心')
  output.textContent = translate(lastMessage)
  if (view === 'edit') previewAvatar()
  if (view !== 'login') return
  const text = (selector, value) => {
    document.querySelector(selector).textContent = translate(value)
  }
  text('#back span', backingUp ? '返回修改' : '返回登录')
  text('#codeTitle', reset ? '新恢复码' : '账号恢复码')
  text('#passwordLabel', reset ? '新密码' : '密码')
  text('#copy span', copied ? '已复制' : '复制恢复码')
  form.password.placeholder = translate(login ? '请输入密码' : form.password.dataset.hint)
  const masked = byId('show').getAttribute('aria-pressed') !== 'true'
  text('#show span', masked ? '显示' : '隐藏')
  if (masked) byId('code').setAttribute('aria-label', translate('恢复码已隐藏'))
}
const controls = document.querySelectorAll('button[data-preference]')
for (const button of controls) bindPicker(button)
window.addEventListener('yahaha-preferences', updateLanguage)
updateLanguage()

function message(text, ok = false) {
  output.classList.toggle('success', ok)
  lastMessage = text
  output.textContent = translate(text)
}

function revealCode(show) {
  const code = byId('code')
  code.textContent = show ? recovery : '•••• •••• •••• ••••'
  if (show) {
    reviewed = true
    code.removeAttribute('aria-label')
  } else code.setAttribute('aria-label', translate('恢复码已隐藏'))
  const button = byId('show')
  button.setAttribute('aria-pressed', String(show))
  button.querySelector('span').textContent = translate(show ? '隐藏' : '显示')
}

function showStep(backup) {
  backingUp = backup
  reviewed = false
  const login = mode === 'login'
  const reset = mode === 'recover'
  const action = backup || login ? mode : 'next'
  byId('credentials').hidden = backup
  byId('backup').hidden = !backup
  byId('back').hidden = !reset && !backup
  byId('replacement').hidden = !reset
  form.saved.disabled = !backup
  form.saved.required = backup
  form.saved.checked = false
  copied = false
  revealCode(false)
  updateLanguage()
  for (const item of form.querySelectorAll('[data-action]'))
    item.hidden = item.dataset.action !== action
  message('')
  if (backup) byId('backup').querySelector('h2').focus()
}

function select(next) {
  if (pending || mode === next) return
  mode = next
  recovery = ''
  const reset = mode === 'recover'
  const login = mode === 'login'
  form.querySelector('nav').hidden = reset
  for (const button of form.querySelectorAll('nav button'))
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  form.querySelector('[data-mode="recover"]').hidden = !login
  byId('reset').hidden = !reset
  byId('usernameRule').hidden = mode !== 'register'
  byId('old').hidden = !reset
  byId('explain').hidden = mode !== 'register'
  form.oldCode.disabled = !reset
  form.oldCode.required = reset
  form.oldCode.value = form.password.value = ''
  form.password.autocomplete = login ? 'current-password' : 'new-password'
  for (const button of form.querySelectorAll('.reveal')) {
    byId(button.getAttribute('aria-controls')).type = 'password'
    button.setAttribute('aria-pressed', 'false')
  }
  showStep(false)
  if (reset) form.username.focus()
}

if (view === 'login') {
  // Keep constraint validation, but use the same translated output as server errors.
  form.addEventListener(
    'invalid',
    (event) => {
      event.preventDefault()
      const field = event.target
      if (field !== form.querySelector('input:invalid')) return
      const required = field.validity.valueMissing
      const messages = {
        username: required ? '请输入用户名' : '3–32 位，英文字母或数字开头，可含 _ 和 -。',
        password: required ? '请输入密码' : form.password.dataset.hint,
        oldCode: '请填写完整的 40 位原恢复码。',
        saved: '请先显示或复制恢复码，保存后再勾选。',
      }
      message(messages[field.name])
      field.focus()
    },
    true,
  )
  for (const button of form.querySelectorAll('[data-mode]'))
    button.onclick = () => select(button.dataset.mode)
  for (const button of form.querySelectorAll('.reveal')) {
    button.onclick = () => {
      const field = byId(button.getAttribute('aria-controls'))
      const show = field.type === 'password'
      field.type = show ? 'text' : 'password'
      button.setAttribute('aria-pressed', String(show))
    }
  }
  byId('back').onclick = () => {
    if (backingUp) showStep(false)
    else select('login')
    form.username.focus()
  }
  form.saved.onchange = () => {
    if (form.saved.checked && !reviewed) {
      form.saved.checked = false
      message('请先显示或复制恢复码，保存后再勾选。')
    }
  }
  byId('show').onclick = () => {
    message('')
    revealCode(byId('show').getAttribute('aria-pressed') !== 'true')
  }
  byId('copy').onclick = async () => {
    try {
      const value = recovery
      await navigator.clipboard.writeText(value)
      if (!backingUp || recovery !== value) return
      reviewed = true
      copied = true
      updateLanguage()
      message('请将恢复码粘贴到密码管理器中保存。', true)
    } catch {
      message('无法自动复制，请点「显示」后手动复制。')
    }
  }
}

function resume() {
  if (!oauth.has('client_id')) return location.assign('/')
  const params = new URLSearchParams()
  for (const name of [
    'client_id',
    'redirect_uri',
    'response_type',
    'scope',
    'state',
    'nonce',
    'code_challenge',
    'code_challenge_method',
    'response_mode',
  ]) {
    if (oauth.has(name)) params.set(name, oauth.get(name))
  }
  location.assign('/api/auth/oauth2/authorize?' + params)
}

function previewAvatar() {
  const color = form.querySelector('input[name="avatarColor"]:checked').dataset.fill
  for (const radio of form.avatar) {
    const svg = radio.nextElementSibling
    svg.firstElementChild.setAttribute('fill', (radio.checked && color) || radio.dataset.fill)
    if (radio.checked) byId('portrait').replaceChildren(svg.cloneNode(true))
  }
  for (const group of form.querySelectorAll('.portraits')) {
    const selected = group.querySelector('input:checked')
    group.querySelector('small').textContent = selected.getAttribute('aria-label')
  }
}

if (view === 'account') {
  try {
    if (sessionStorage.getItem('yahaha.profileSaved')) {
      sessionStorage.removeItem('yahaha.profileSaved')
      message('资料已保存。', true)
    }
  } catch {}
}

if (view === 'edit') {
  function generateName(keepAdjective) {
    const label = form.querySelector('input[name="avatar"]:checked').getAttribute('aria-label')
    form.nickname.value = nickname(
      label,
      document.documentElement.lang === 'en',
      form.nickname.value,
      keepAdjective,
    )
    form.nickname.dataset.linked = 'true'
    message('')
  }
  byId('shuffleNickname').onclick = () => generateName(false)
  for (const button of form.querySelectorAll('[data-shuffle]')) {
    button.onclick = () => {
      const radios = form.elements.namedItem(button.dataset.shuffle)
      const options = Array.from(radios).filter((radio) => !radio.checked)
      options[Math.floor(Math.random() * options.length)].click()
    }
  }
  form.oninput = ({ target }) => {
    if (target === form.nickname) form.nickname.dataset.linked = 'false'
    if (target.name === 'avatar' && form.nickname.dataset.linked === 'true')
      generateName(true)
    if (target.type === 'radio') previewAvatar()
    message('')
  }
  form.nickname.addEventListener('invalid', (event) => {
    event.preventDefault()
    message('请填写 1–32 位昵称并选择头像。')
    form.nickname.focus()
  })
}

form.onsubmit = async (event) => {
  event.preventDefault()
  if (pending) return
  if (view === 'login' && mode !== 'login' && !backingUp) {
    if (mode === 'recover') {
      form.oldCode.value = form.oldCode.value.trim().toLowerCase()
      if (!/^[a-f0-9]{40}$/.test(form.oldCode.value)) {
        message('请填写完整的 40 位原恢复码。')
        form.oldCode.focus()
        return
      }
    }
    recovery ||= freshCode()
    showStep(true)
    return
  }
  message('')
  if (backingUp && (!reviewed || !form.saved.checked)) {
    message('请先显示或复制恢复码，保存后再勾选。')
    return
  }
  pending = true
  form.setAttribute('aria-busy', 'true')
  form.inert = true
  try {
    if (view === 'edit') {
      const name = form.nickname.value.trim()
      if (!name) return message('请填写 1–32 位昵称并选择头像。')
      const res = await fetch('/account/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: byId('username').textContent,
          name,
          profileMode: form.nickname.dataset.linked === 'true' ? 'linked' : 'custom',
          avatar: Number(form.avatar.value),
          avatarColor: Number(form.avatarColor.value),
        }),
      })
      if (!res.ok)
        return message((await res.json()).message || '提交失败，请检查输入后重试。')
      try {
        sessionStorage.setItem('yahaha.profileSaved', '1')
      } catch {}
      location.replace('/')
      return
    }
    if (view === 'account') {
      if (event.submitter?.value !== 'logout') return
      // A native no-referrer form posts Origin: null. Fetch preserves the same-origin check.
      const res = await fetch('/account/logout', { method: 'POST' })
      if (!res.ok) throw Error('退出未完成，请重试。')
      location.replace('/login')
      return
    }
    const consent = view === 'consent'
    const body = consent
      ? { accept: event.submitter?.value === 'yes', oauth_query: oauth.toString() }
      : {
          username: form.username.value.trim(),
          ...(mode === 'register' && { language: document.documentElement.lang }),
          password: form.password.value,
          ...(mode === 'recover' && { oldCode: form.oldCode.value }),
          ...(backingUp && { newCode: recovery }),
        }
    const res = await fetch(consent ? '/api/auth/oauth2/consent' : '/account/' + mode, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) {
      if (backingUp && res.status === 400) showStep(false)
      message(data.message || '提交失败，请检查输入后重试。')
      return
    }
    if (consent) {
      if (data.url) location.assign(data.url)
      else message('授权未完成，请返回应用重试。')
      return
    }
    recovery = ''
    revealCode(false)
    form.password.value = form.oldCode.value = ''
    if (mode === 'recover') {
      pending = false
      select('login')
      message('密码已重设，原恢复码已失效。请用新密码登录。', true)
      return
    }
    resume()
  } catch {
    message('无法连接账号中心，请检查网络后重试。')
  } finally {
    pending = false
    form.inert = false
    form.removeAttribute('aria-busy')
  }
}
