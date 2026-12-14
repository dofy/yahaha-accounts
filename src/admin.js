import { administrator } from './admin-access.js'
import { accountReport, adminActions, adminUser, auditPage, changeAccount, userCounts, userPage } from './admin-data.js'
import { adminPage, auditList, gamesPage, recordsPage, reportPage, userDetails, userList } from './admin-page.js'
import { gameRecords, gameReport, recordOptions } from './admin-games.js'
import { readSmallBody } from './request-body.js'

const html = (body, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id)

function readCursor(value) {
  if (!value || value.length > 128) return null
  try {
    const [stamp, id] = JSON.parse(value)
    return Number.isSafeInteger(stamp) && validId(id) ? [stamp, id] : null
  } catch {
    return null
  }
}

export async function handleAdmin(request, env, origin, assets, keys) {
  const { pathname, searchParams, origin: requestedOrigin } = new URL(request.url)
  if (requestedOrigin !== origin) return new Response(null, { status: 403 })
  const actor = await administrator(request, env, keys)
  if (!actor) return new Response('需要管理员权限。', { status: 403 })

  const { DB: db } = env
  if (request.method === 'POST' && pathname === '/admin/action') {
    if (request.headers.get('Origin') !== origin) return new Response(null, { status: 403 })
    if (request.headers.get('Content-Type')?.split(';', 1)[0] !== 'application/x-www-form-urlencoded')
      return new Response(null, { status: 415 })
    const body = await readSmallBody(request)
    if (body === null) return new Response(null, { status: 413 })
    const form = new URLSearchParams(body)
    const id = form.get('user')
    const action = form.get('action')
    if (!validId(id) || !adminActions.includes(action)) return new Response(null, { status: 400 })
    const result = await changeAccount(db, id, actor, action)
    const user = await adminUser(db, id)
    if (!user) return new Response(null, { status: 404 })
    if (!result)
      return html(adminPage(actor, 'users',
        userDetails(user, { notice: '账号状态已更新，请确认当前状态后重试。' })), 409)
    if (result.resetCode)
      return html(adminPage(actor, 'users', userDetails(user, { resetCode: result.resetCode })))
    return new Response(null, { status: 303, headers: { Location: '/admin?user=' + id } })
  }
  if (request.method !== 'GET') return new Response(null, { status: 405 })
  if (pathname === '/admin/style.css')
    return new Response(assets.css, { headers: { 'Content-Type': 'text/css; charset=utf-8' } })
  if (pathname === '/admin/filters.js')
    return new Response(assets.filters, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
  if (pathname !== '/admin' && pathname !== '/admin/') return new Response(null, { status: 404 })

  const tab = searchParams.get('tab')
  if (tab === 'reports') return html(adminPage(actor, tab, reportPage(await accountReport(db))))
  if (tab === 'audit') {
    const before = readCursor(searchParams.get('before'))
    const { results } = await auditPage(db, before)
    return html(adminPage(actor, tab, auditList(results, before)))
  }
  const requested = searchParams.get('status')
  const filters = {
    q: (searchParams.get('q') ?? '').trim().slice(0, 100),
    status: ['active', 'banned', 'reset'].includes(requested) ? requested : 'all',
    before: readCursor(searchParams.get('before')),
    after: searchParams.has('before') ? null : readCursor(searchParams.get('after')),
  }
  if (tab === 'games') {
    if (!searchParams.has('game')) return html(adminPage(actor, tab, gamesPage(await gameReport(env))))
    const options = recordOptions(searchParams)
    if (!options) return html(adminPage(actor, tab, '<h1>找不到游戏明细</h1>'), 404)
    const id = searchParams.get('user')
    const user = validId(id) ? await adminUser(db, id) : null
    if (id !== null && !user) return html(adminPage(actor, tab, '<h1>找不到该用户</h1>'), 404)
    const result = await gameRecords(env, options, user)
    const title = options.view === 'matches' ? '对局记录' : '课程进度'
    return html(adminPage(actor, tab, recordsPage(result, options, user, filters), title))
  }
  if (searchParams.has('user')) {
    const id = searchParams.get('user')
    const user = validId(id) ? await adminUser(db, id) : null
    if (!user) return html(adminPage(actor, 'users', '<h1>找不到该用户</h1><a href="/admin">返回用户列表</a>'), 404)
    const requested = searchParams.get('action')
    const allowed = user.bannedAt ? ['unban'] : ['ban', 'reset']
    const action = allowed.includes(requested) ? requested : null
    const games = action ? null : await gameReport(env, user.id)
    const profile = userDetails(user, { action, games, filters })
    const response = html(adminPage(actor, 'users', profile, user.email.split('@')[0]))
    // Native form submissions from a no-referrer page send Origin: null.
    if (action) response.headers.set('Referrer-Policy', 'same-origin')
    return response
  }
  const [page, counts] = await Promise.all([userPage(db, filters), userCounts(db)])
  return html(adminPage(actor, 'users', userList(page, filters, counts)))
}
