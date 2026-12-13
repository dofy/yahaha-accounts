const form = document.querySelector('form')
const output = document.querySelector('output')
const oauth = new URLSearchParams(location.search)
let mode = 'login'
const freshCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
function select(next) {
  mode = next
  const backup = next !== 'login'
  document.querySelector('#backup').hidden = !backup
  document.querySelector('#old').hidden = next !== 'recover'
  form.oldCode.required = next === 'recover'
  form.saved.required = backup
  form.saved.checked = false
  form.newCode.value = backup ? freshCode() : ''
  form.password.autocomplete = backup ? 'new-password' : 'current-password'
  document.querySelector('#submit').textContent = {
    login: '登录',
    register: '创建账号',
    recover: '重设密码',
  }[next]
  output.textContent = ''
}
document
  .querySelectorAll('[data-mode]')
  .forEach((button) => (button.onclick = () => select(button.dataset.mode)))
form.onsubmit = async (event) => {
  event.preventDefault()
  const button = event.submitter
  button.disabled = true
  try {
    const consent = location.pathname === '/consent'
    const body = consent
      ? { accept: button.value === 'yes', oauth_query: oauth.toString() }
      : {
          username: form.username.value.trim(),
          password: form.password.value,
          oldCode: form.oldCode.value,
          newCode: form.newCode.value,
        }
    const res = await fetch(
      consent ? '/api/auth/oauth2/consent' : '/account/' + mode,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    )
    const data = await res.json()
    if (!res.ok) throw Error(data.message || '请求失败，请稍后重试')
    if (consent && data.url) {
      location.assign(data.url)
      return
    }
    if (mode === 'recover') {
      select('login')
      output.textContent = '密码已重设，请重新登录。'
      return
    }
    if (oauth.has('client_id')) {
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
    } else location.assign('/')
  } catch (error) {
    output.textContent = error.message
  } finally {
    button.disabled = false
  }
}
