import { WorkerEntrypoint } from 'cloudflare:workers'
import { portrait } from './avatars.js'
import {
  avatarOf,
  chessProfile,
  parsePortrait,
  randomProfile,
  updateProfile,
  validProfile,
} from './profile.js'
import { accountEmail, accountService, digest, usernamePattern } from './auth.js'
import { validPasswordLength } from './password.js'
import { hashPassword } from 'better-auth/crypto'
import { page } from './page.js'
import { english } from './messages.js'
import preferences from './preferences.js?raw'
import browser from './browser.js?raw'
import names from './names.js?raw'
import picker from './ui/picker.js?raw'
import pickerCss from './ui/picker.css?raw'
import css from './account.css?raw'
import logo from './logo.svg?raw'
import engraving from './engraving.svg?raw'

const json = (body, status = 200) => Response.json(body, { status })
const publicApi = new Set([
  'oauth2/authorize',
  'oauth2/token',
  'oauth2/userinfo',
  'oauth2/consent',
  'oauth2/end-session',
  'jwks',
  '.well-known/openid-configuration',
  '.well-known/oauth-authorization-server',
])
const recoveryPattern = /^[a-f0-9]{40}$/
async function handle(request, env) {
  const url = new URL(request.url)
  const origin = env.AUTH_ORIGIN || 'https://auth.yahaha.net'
  const path = url.pathname
  const asset = (body, type) =>
    new Response(body, { headers: { 'Content-Type': type + '; charset=utf-8' } })
  if (path.startsWith('/avatars/')) {
    const ids = parsePortrait(path)
    const svg = ids && portrait(ids.avatar, ids.avatarColor)
    return svg ? asset(svg, 'image/svg+xml') : json({}, 404)
  }
  if (path === '/preferences.js') return asset(preferences, 'text/javascript')
  if (path === '/picker.js') return asset(picker, 'text/javascript')
  if (path === '/names.js') return asset(names, 'text/javascript')
  if (path === '/account.js')
    return asset(
      'const english = ' + JSON.stringify(english) + '\n' + browser,
      'text/javascript',
    )
  if (path === '/account.css') return asset(pickerCss + '\n' + css, 'text/css')
  if (path === '/logo.svg' || path === '/favicon.svg' || path === '/favicon.ico')
    return asset(logo, 'image/svg+xml')
  if (path === '/engraving.svg') return asset(engraving, 'image/svg+xml')
  if (path === '/login' || path === '/consent')
    return asset(page(path.slice(1), url.searchParams), 'text/html')
  const auth = accountService(env)
  if (path === '/') {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return Response.redirect(origin + '/login', 302)
    const { name, image, email, profileMode } = session.user
    return asset(
      page('account', undefined, {
        username: email.split('@')[0],
        name,
        linked: profileMode === 'default' || profileMode === 'linked',
        ...avatarOf(image),
      }),
      'text/html',
    )
  }
  if (path.startsWith('/api/auth/') && publicApi.has(path.slice(10)))
    return auth.handler(request)
  if (!path.startsWith('/account/') || request.method !== 'POST') return json({}, 404)
  if (request.headers.get('Origin') !== origin) return json({}, 403)
  if (path === '/account/logout') {
    const result = await auth.api.signOut({
      headers: request.headers,
      asResponse: true,
    })
    const headers = new Headers(result.headers)
    headers.set('Location', '/login')
    return new Response(null, { status: 303, headers })
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json'))
    return json({}, 415)
  if (
    !(
      await env.ATTEMPTS.limit({
        key: request.headers.get('CF-Connecting-IP') || 'local',
      })
    ).success
  )
    return json({ message: '尝试次数过多，请稍后再试。' }, 429)
  const reader = request.body?.getReader()
  if (!reader) return json({}, 400)
  const chunks = []
  let length = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > 4096) {
      await reader.cancel()
      return json({}, 413)
    }
    chunks.push(value)
  }
  let data
  try {
    data = JSON.parse(await new Blob(chunks).text())
  } catch {
    return json({}, 400)
  }
  if (path === '/account/profile') {
    const session = await auth.api.getSession({ headers: request.headers })
    if (
      !session ||
      typeof data?.username !== 'string' ||
      accountEmail(data.username) !== session.user.email
    )
      return json({ message: '登录状态已改变，请刷新页面。' }, 401)
    if (!validProfile(data))
      return json({ message: '请填写 1–32 位昵称并选择头像。' }, 400)
    if (!(await updateProfile(env.DB, session.user.id, data)))
      return json({ message: '登录状态已改变，请刷新页面。' }, 401)
    return json({ ok: true })
  }
  if (
    !data ||
    typeof data.username !== 'string' ||
    !usernamePattern.test(data.username) ||
    !validPasswordLength(data.password)
  )
    return json({ message: '请检查用户名和密码长度。' }, 400)
  const email = accountEmail(data.username)
  const body = { email, password: data.password }
  if (path === '/account/recover') {
    if (
      !recoveryPattern.test(data.oldCode) ||
      !recoveryPattern.test(data.newCode) ||
      data.oldCode === data.newCode
    )
      return json({}, 400)
    const oldHash = await digest(data.oldCode)
    const owner = 'SELECT id FROM user WHERE email=? AND recoveryHash=?'
    if (!(await env.DB.prepare(owner).bind(email, oldHash).first()))
      return json({ message: '用户名或恢复码有误。' }, 400)
    const password = await hashPassword(data.password)
    const result = await env.DB.batch([
      env.DB.prepare(
        "UPDATE account SET password=? WHERE providerId='credential' AND userId IN (" +
          owner +
          ')',
      ).bind(password, email, oldHash),
      env.DB.prepare('DELETE FROM session WHERE userId IN (' + owner + ')').bind(
        email,
        oldHash,
      ),
      env.DB.prepare(
        'UPDATE user SET recoveryHash=? WHERE email=? AND recoveryHash=?',
      ).bind(await digest(data.newCode), email, oldHash),
    ])
    return result[2].meta.changes
      ? json({ ok: true })
      : json({ message: '恢复码已使用。' }, 400)
  }
  const register = path === '/account/register'
  if (!register && path !== '/account/login') return json({}, 404)
  if (register) {
    if (!recoveryPattern.test(data.newCode)) return json({}, 400)
    Object.assign(body, {
      ...randomProfile(data.language === 'en'),
      recoveryHash: await digest(data.newCode),
    })
  }
  const headers = new Headers(request.headers)
  headers.delete('content-length')
  const response = await auth.handler(
    new Request(origin + '/api/auth/' + (register ? 'sign-up/email' : 'sign-in/email'), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  )
  if (!response.ok)
    return json(
      { message: register ? '用户名不可用或注册失败。' : '用户名或密码有误。' },
      response.status,
    )
  const result = json({ ok: true })
  for (const cookie of response.headers.getSetCookie())
    result.headers.append('Set-Cookie', cookie)
  return result
}
export default {
  async fetch(request, env) {
    const response = await handle(request, env)
    const headers = new Headers(response.headers)
    headers.set('Cache-Control', 'no-store')
    headers.set('Referrer-Policy', 'no-referrer')
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    )
    return new Response(response.body, { status: response.status, headers })
  },
}

// This entrypoint has no public route. Only the two chess Workers bind to it.
export class ChessProfiles extends WorkerEntrypoint {
  async fetch(request) {
    if (request.method !== 'POST') return json({}, 405)
    const { subject, initial } = await request.json()
    const profile = await chessProfile(this.env.DB, subject, initial)
    return profile ? json(profile) : json({}, 404)
  }
}
