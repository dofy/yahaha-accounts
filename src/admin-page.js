import metadata from '../package.json' with { type: 'json' }
import { escape } from './page.js'
import { icon } from './icons.js'
import { avatarOf } from './profile.js'
import { portrait } from './avatars.js'
import { picker } from './ui/picker-markup.js'
import { pageSize } from './admin-data.js'
import { recordFilters } from './admin-games.js'
import lessons from './lessons.json' with { type: 'json' }

const f = new Intl.NumberFormat('zh-CN')
const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
})
function time(value) {
  const stamp = new Date(value)
  return value && Number.isFinite(stamp.getTime()) ? date.format(stamp) : '—'
}
const number = (value) => f.format(value ?? 0)
const username = (user) => user.email.split('@')[0]
const href = (query) => {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value))
  return escape('/admin' + (params.size ? '?' + params : ''))
}
const tabs = { users: '用户管理', games: '游戏数据', reports: '数据报表', audit: '操作记录' }
const statusLabel = { all: '全部状态', active: '正常', banned: '已封禁', reset: '待重置密码' }
const actionLabel = { ban: '封禁账号', unban: '解封账号', reset: '发起密码重置' }
const actionIcon = { ban: 'ban', unban: 'check', reset: 'key' }
const actionDescription = {
  ban: '封禁后，用户将无法登录或使用恢复码。账号中心和三款游戏的会话及授权令牌都会失效。',
  unban: '解封后，此账号可以重新登录。需要重置密码的账号仍须完成重置。',
  reset: '账号中心和三款游戏的会话及授权令牌都会失效。新恢复码 30 分钟内有效，用户需要用它设置新密码。',
}

export function adminPage(actor, tab, content, title) {
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escape(title || tabs[tab])} · Yahaha 账号后台</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/admin/style.css"></head>
<body>
<a class="skip" href="#content">跳至内容</a>
<header class="top"><div class="shell masthead">
  <a class="brand" href="/admin"><img src="/logo.svg" alt="" width="32" height="34"><strong>Yahaha</strong><span>账号后台</span></a>
  <nav class="tabs" aria-label="账号后台">${Object.entries(tabs).map(([key, label]) =>
    `<a href="${href({ tab: key === 'users' ? '' : key })}"${key === tab ? ' aria-current="page"' : ''}>${icon(key)}${label}</a>`).join('')}</nav>
  <div class="identity"><span title="${escape(actor)}">${icon('shield')}<bdi>${escape(actor)}</bdi></span>
    <a href="/cdn-cgi/access/logout" aria-label="退出后台" title="退出后台">${icon('logout')}</a></div>
</div></header>
<main class="shell" id="content">${content}</main>
<footer class="shell credits">
  <span>© ${new Date().getFullYear()} Seven</span>
  <span>Powered by <a href="https://yahaha.net/" rel="noreferrer" target="_blank">yahaha.net</a></span>
  <samp>v${metadata.version}</samp>
</footer>
</body></html>`
}

function heading(tab, query = {}) {
  return `<div class="heading"><h1>${tabs[tab]}</h1>
    <a class="refresh" href="${href({ tab: tab === 'users' ? '' : tab, ...query })}">${icon('refresh')}刷新</a></div>`
}

function status(user) {
  const key = user.bannedAt != null ? 'banned' : user.resetExpiresAt != null ? 'reset' : 'active'
  return `<span class="status ${key}">${statusLabel[key]}</span>`
}

function avatar(user) {
  const { avatar, avatarColor } = avatarOf(user.image)
  return `<span class="avatar">${portrait(avatar, avatarColor)}</span>`
}

function metrics(items) {
  return `<dl class="metrics">${items.map(([mark, name, total]) =>
    `<div><dt><span class="tile ${mark}">${icon(mark)}</span>${name}</dt><dd>${number(total)}</dd></div>`).join('')}</dl>`
}

function filters(q, current) {
  const options = Object.entries(statusLabel)
  return `<form class="filters" role="search" method="get" action="/admin">
    <label class="search">${icon('search')}<input type="search" name="q" aria-label="搜索用户"
      value="${escape(q)}" maxlength="100" placeholder="用户名、昵称或用户 ID"></label>
    <label class="native">${icon('status')}<select name="status" aria-label="账号状态">${options.map(([key, label]) =>
      `<option value="${key}"${key === current ? ' selected' : ''}>${label}</option>`).join('')}</select>${icon('down')}</label>
    ${picker('status', '账号状态', options, current)}
    <button class="button" type="submit">查询</button>
    ${q || current !== 'all' ? `<a class="clear" href="/admin">${icon('cancel')}清空筛选</a>` : ''}
  </form><script type="module" src="/admin/filters.js"></script>`
}

function paging(name, count, previous, next, labels = ['上一页', '下一页']) {
  return `<nav class="paging" aria-label="${name}分页"><span>本页 ${number(count)} 条</span>
    ${previous ? `<a href="${previous}">${icon('back')}${labels[0]}</a>` : ''}
    ${next ? `<a href="${next}">${labels[1]}${icon('next')}</a>` : ''}</nav>`
}

function empty(text, columns) {
  return `<tr><td colspan="${columns}" class="empty">${icon('info')}${text}</td></tr>`
}

function listQuery({ q, status, before, after } = {}) {
  return {
    q,
    status: status === 'all' ? '' : status,
    before: before && JSON.stringify(before),
    after: after && JSON.stringify(after),
  }
}

export function userList({ users, previous, next }, options, counts) {
  const { q, status: current } = options
  const query = listQuery(options)
  const cursor = (user) => JSON.stringify([user.registered ?? 0, user.id])
  const base = { q, status: query.status }
  return `${heading('users', query)}
${metrics([
    ['users', '全部用户', counts.users], ['register', '近 7 天新增', counts.recent],
    ['key', '待重置密码', counts.resets], ['ban', '已封禁', counts.banned],
  ])}
<section class="panel directory" aria-label="用户列表">
${filters(q, current)}
<div class="table-wrap"><table class="users-table">
  <thead><tr><th scope="col">用户名</th><th scope="col" class="wide">昵称</th><th scope="col">账号状态</th>
    <th scope="col" class="wide">有效会话</th><th scope="col" class="wide">注册时间</th><th scope="col"><span class="sr">操作</span></th></tr></thead>
  <tbody>${users.map((user) => {
    const url = href({ user: user.id, ...query })
    return `<tr>
    <th scope="row"><a class="person" href="${url}">${avatar(user)}<span><bdi>${escape(username(user))}</bdi>
      <small>${escape(user.name)}</small></span></a></th>
    <td class="wide">${escape(user.name)}</td><td>${status(user)}</td>
    <td class="wide"><span class="sessions">${icon('session')}${number(user.sessions)}</span></td>
    <td class="wide numeric">${time(user.registered * 1000)}</td>
    <td class="open"><a href="${url}" aria-label="查看 ${escape(username(user))} 的资料"><span>详情</span>${icon('next')}</a></td>
  </tr>`
  }).join('') || empty(q || current !== 'all' ? '没有匹配的用户，请修改搜索条件或清空筛选。' : '暂无注册用户。', 6)}</tbody>
</table></div>
${paging('用户', users.length, previous && href({ ...base, after: users.length && cursor(users[0]) }),
    next && users.length && href({ ...base, before: cursor(users.at(-1)) }))}
</section>`
}

function accountActions(user, action) {
  if (action) return `<section class="notice confirmation"><h2>${icon(actionIcon[action])}${actionLabel[action]}</h2>
    <p>${actionDescription[action]}</p>
    <form class="actions" method="post" action="/admin/action">
      <input type="hidden" name="user" value="${escape(user.id)}">
      <input type="hidden" name="action" value="${action}">
      <button type="submit" class="button ${action === 'unban' ? '' : 'danger'}">确认${actionLabel[action]}</button>
      <a href="${href({ user: user.id })}">取消</a>
    </form>
  </section>`
  const actions = user.bannedAt ? ['unban'] : ['reset', 'ban']
  return `<div class="actions">${actions.map((key) =>
    `<a class="button secondary ${key === 'ban' ? 'danger' : ''}" href="${href({ user: user.id, action: key })}">${icon(actionIcon[key])}${actionLabel[key]}</a>`).join('')}</div>`
}

export function userDetails(user, { action, notice, resetCode, games, filters } = {}) {
  return `<a class="back" href="${href(listQuery(filters))}">${icon('back')}返回用户列表</a>
<section class="panel profile">
  <div class="profile-top">${avatar(user)}
    <div class="profile-name"><h1><bdi>${escape(username(user))}</bdi></h1><p>${escape(user.name)}</p></div>
    ${status(user)}${action ? '' : accountActions(user)}
  </div>
  <dl class="details">
    <div><dt>用户 ID</dt><dd>${escape(user.id)}</dd></div>
    <div><dt>注册时间</dt><dd>${time(user.registered * 1000)}</dd></div>
    <div><dt>有效会话</dt><dd>${number(user.sessions)}</dd></div>
    ${user.bannedAt ? `<div><dt>封禁时间</dt><dd>${time(user.bannedAt)}</dd></div>` : ''}
    ${user.resetExpiresAt ? `<div><dt>恢复码到期时间</dt><dd>${time(user.resetExpiresAt)}</dd></div>` : ''}
  </dl>
</section>
${notice ? `<p role="status" class="notice">${escape(notice)}</p>` : ''}
${resetCode ? `<section class="notice"><h2>${icon('key')}新恢复码</h2>
  <p>请把恢复码私下交给该用户。用户可在登录页选择「忘记密码？」设置新密码。离开此页后无法再次查看。</p>
  <label>一次性恢复码<input readonly value="${escape(resetCode)}" autocomplete="off" spellcheck="false"></label>
</section>` : ''}
${action ? accountActions(user, action) : ''}
${games ? `<h2 class="subhead">${icon('games')}游戏数据</h2>${gamePanels(games, user, filters)}` : ''}`
}

const games = [
  ['chess', '国际象棋', 'knight'],
  ['xiangqi', '中国象棋', 'xiangqi'],
  ['battleship', '大海战', 'ship'],
]

function breakdown(items) {
  const total = items.reduce((sum, [, n]) => sum + (n ?? 0), 0)
  let offset = 0
  const segments = items.map(([, value], index) => {
    const width = total ? (value ?? 0) * 100 / total : 0
    const rect = `<rect class="part-${index}" x="${offset}" width="${width}" height="8"/>`
    offset += width
    return rect
  })
  return `<svg class="distribution" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">${segments.join('')}</svg>
    <dl class="breakdown">${items.map(([name, value], index) =>
      `<div><dt><i class="part-${index}"></i>${name}</dt><dd>${number(value)}</dd></div>`).join('')}</dl>`
}

function gamePanels(data, personal, filters) {
  return `<div class="game-panels">${games.map(([key, label, mark]) => {
    const row = data[key]
    const battle = key === 'battleship'
    const title = `<h3><span class="tile ${mark}">${icon(mark)}</span>${label}</h3>`
    if (row.unavailable)
      return `<section class="panel game">${title}<p class="unavailable">${icon('info')}${row.unavailable}</p></section>`
    const total = battle ? row.matches : row.saves
    const base = { tab: 'games', game: key, user: personal?.id, ...listQuery(filters) }
    const matches = href(base)
    const progress = href({ ...base, view: 'lessons' })
    return `<section class="panel game">
      ${title}
      <a class="game-total" href="${matches}"><strong>${number(total)}</strong>${battle ? '已结算对局' : '对局存档'}</a>
      ${battle ? breakdown([['胜场', row.wins], ['负场', row.losses]]) :
        breakdown([['人机对局', row.computer], ['好友对局', row.friends], ['棋谱', row.records]])}
      <dl class="game-extra">
        ${personal ? '' : `<div><dt>${battle ? '参战账号' : '有对局存档的账号'}</dt><dd>${number(row.players)}</dd></div>`}
        ${battle ? `<div><dt>${personal ? '胜率' : '玩家战绩条数'}</dt><dd>${personal ?
          (row.results ? (100 * row.wins / row.results).toFixed(1) + '%' : '—') : number(row.results)}</dd></div>` :
          `<div><dt>已完成 / 已开始的课程</dt><dd><a href="${progress}">${number(row.completed)} / ${number(row.started)}</a></dd></div>`}
      </dl>
      <div class="game-links">
        <a href="${matches}" aria-label="${label}对局记录">${icon('history')}对局记录${icon('next')}</a>
        ${battle ? '' : `<a href="${progress}" aria-label="${label}课程进度">${icon('book')}课程进度${icon('next')}</a>`}
      </div>
    </section>`
  }).join('')}</div>`
}

export function gamesPage(data) {
  return `${heading('games')}${gamePanels(data)}
  <section class="panel guide"><h2>${icon('info')}统计口径</h2>
    <p>棋类按账号统计云端存档，同一场好友对局可能由双方分别保存。课程按账号与课程的组合计数。</p>
    <p>大海战按对局去重，胜负按登录玩家分别记录。同一场对局可能有两条战绩。</p>
    <p>仅统计已同步的游戏数据。前往<a href="/admin">用户管理</a>，打开账号详情可查看个人记录。</p>
    ${Object.values(data).some((row) => row.unavailable === '未接入') ? '<p>未接入的游戏需要先在后台部署配置中绑定对应的游戏数据库。</p>' : ''}
  </section>`
}

function playerLink(names, key) {
  const player = names.get(key)
  return player
    ? `<a class="record-player" href="${href({ user: player.id })}">${icon('user')}<bdi>${escape(player.username)}</bdi></a>`
    : '<span class="muted">未匹配账号</span>'
}

function chessRecord(row, game) {
  const side = color => color === 'w' ? (game === 'chess' ? '白方' : '红方') : '黑方'
  const record = row.kind === 'record'
  const level = ['启蒙', '简单', '进阶', '困难', '大师'][row.level]
  const label = recordFilters.matches[row.kind]
  const moves = row.moves
  let result = row.resigned ? '已认输' : '未记录结果'
  if (row.winner === 'draw') result = '和棋'
  else if (row.winner) result = side(row.winner) + '胜'
  const details = moves.length || row.fen ? `<details class="moves">
    <summary>${icon('down')}查看${moves.length ? '棋步' : '起始局面'}</summary>
    ${row.fen ? `<p>起始局面 <code>${escape(row.fen)}</code></p>` : ''}
    ${moves.length ? `<ol>${moves.map(move => `<li>${escape(move)}</li>`).join('')}</ol>` : ''}
  </details>` : ''
  return `<div class="record-title"><strong>${label}${row.kind === 'computer' ? ' · ' + level : ''}</strong>
    <small>${record ? '先行' : '执子'} · ${side(row.side)} · ${number(moves.length)} 手</small></div>
    <div><span class="status">${result}</span></div>
    <div class="record-date"><span>更新 ${time(row.updated)}</span><small>开始 ${time(row.started)}</small></div>
    ${details}`
}

function lessonRecord(row) {
  const info = Object.hasOwn(lessons, row.lesson) ? lessons[row.lesson] : null
  const done = row.completed > 0
  let progress = ''
  if (info) {
    const { total, mode } = info
    const steps = mode === 'direct' ? row.steps : Math.ceil((row.steps - Number(mode === 'reply')) / 2)
    const count = done ? total : Math.max(0, Math.min(steps, total))
    progress = `<progress max="${total}" value="${count}" aria-label="课程进度"></progress>${count} / ${total} 步`
  }
  return `<div class="record-title"><strong>${escape(info?.title ?? row.lesson)}</strong>
    <small>${info ? escape(info.chapter) : '未收录课程'}</small></div>
    <div><span class="status ${done ? 'active' : 'reset'}">${done ? '已完成' : '学习中'}</span>
    <small class="lesson-steps">${progress}</small></div>
    <div class="record-date"><span>更新 ${time(row.updated)}</span>
      <small>答错 ${number(row.errors)} 次${done ? ' · 完成 ' + time(row.completed) : ''}</small></div>`
}

function battleRecord(row, names, personal) {
  return `<div class="record-title"><strong>对局 #${escape(row.game.slice(0, 8))}</strong></div>
    ${row.players.map(({ won, subject }) => `<div class="participant">
      <span class="status ${won ? 'active' : 'banned'}">${won ? '胜' : '负'}</span>
      ${personal ? '' : playerLink(names, subject)}</div>`).join('')}`
}

export function recordsPage(result, options, user, filters) {
  const { game, view, filter, page } = options
  const [, label, mark] = games.find(([key]) => key === game)
  const battle = game === 'battleship'
  const base = { tab: 'games', game, ...(user ? { user: user.id, ...listQuery(filters) } : {}) }
  const query = { ...base, view, filter: filter === 'all' ? '' : filter }
  const url = n => href({ ...query, page: n > 1 ? n : '' })
  const back = user ? href({ user: user.id, ...listQuery(filters) }) : '/admin?tab=games'
  const header = `<a class="back" href="${back}">${icon('back')}返回${user ? '用户详情' : '游戏数据'}</a>
    <div class="heading">
      <h1 class="record-heading"><span class="tile ${mark}">${icon(mark)}</span>${label}${user ? `<bdi>${escape(username(user))}</bdi>` : ''}</h1>
      <a class="refresh" href="${url(page)}">${icon('refresh')}刷新</a>
    </div>`
  const toolbar = `<div class="record-tools">
    <nav aria-label="游戏明细">
      <a href="${href(base)}"${view === 'matches' ? ' aria-current="page"' : ''}>${icon('history')}对局记录</a>
      ${battle ? '' : `<a href="${href({ ...base, view: 'lessons' })}"${view === 'lessons' ? ' aria-current="page"' : ''}>${icon('book')}课程进度</a>`}
    </nav>
    ${battle ? '' : `<nav aria-label="筛选明细">${Object.entries(recordFilters[view]).map(([key, name]) =>
      `<a href="${href({ ...base, view, filter: key === 'all' ? '' : key })}"${filter === key ? ' aria-current="true"' : ''}>${name}</a>`).join('')}</nav>`}
  </div>`
  const { rows, next, names, unavailable } = result
  const body = !rows?.length
    ? `<p class="empty">${icon('info')}${unavailable || (view === 'lessons' ? '暂无符合条件的课程进度' : '暂无符合条件的对局记录')}</p>`
    : `<ol class="record-list${battle ? ' battles' : ''}${user ? ' personal' : ''}">${rows.map(row =>
      `<li>${battle ? battleRecord(row, names, user) : `${user ? '' : playerLink(names, row.owner)}
        ${view === 'lessons' ? lessonRecord(row) : chessRecord(row, game)}`}</li>`).join('')}</ol>`
  return `${header}<section class="panel">${toolbar}${body}
    ${unavailable ? '' : paging('游戏明细', rows.length, page > 1 && url(page - 1), next && url(page + 1))}
  </section>${battle ? '<p class="records-note">每局仅展示已登录玩家的战绩。大海战未保存结算时间和逐步操作。</p>' : ''}`
}

function registrations(days) {
  const total = days.reduce((sum, day) => sum + day.total, 0)
  const peak = Math.max(...days.map((day) => day.total))
  const ceiling = Math.max(1, peak)
  return `<section class="panel report">
    <h2>${icon('calendar')}近 30 天注册</h2>
    <p>新增 ${number(total)} 个账号，单日最高 ${number(peak)} 个。按 UTC 日期统计。</p>
    <ol class="chart" aria-hidden="true">${days.map(({ day, total }) =>
      `<li title="${day} · ${total}"${peak && total === peak ? ' class="peak"' : ''}><svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <rect width="100" height="${100 * total / ceiling}" y="${100 - 100 * total / ceiling}"/>
      </svg></li>`).join('')}</ol>
    <div class="axis"><span>${days[0].day}</span><span>${days.at(-1).day}</span></div>
    <details><summary>查看每日数据</summary>
      <div class="table-wrap"><table><thead><tr><th scope="col">日期（UTC）</th><th scope="col">新账号</th></tr></thead>
        <tbody>${[...days].reverse().map(({ day, total }) =>
          `<tr><th scope="row">${day}</th><td>${number(total)}</td></tr>`).join('')}</tbody>
      </table></div>
    </details>
  </section>`
}

export function reportPage({ summary, days, clients }) {
  return `${heading('reports')}
  ${metrics([
    ['users', '用户总数', summary.users], ['ban', '已封禁', summary.banned], ['key', '待重置密码', summary.resets],
    ['user', '有效会话用户', summary.signedIn], ['session', '有效会话', summary.sessions], ['audit', '近 30 天操作', summary.actions],
  ])}
  ${registrations(days)}
  <section class="panel report"><h2>${icon('apps')}OAuth 应用</h2>
    <p>第一方应用可跳过授权确认，已记录授权用户数仅统计保存的授权记录。</p>
    <div class="table-wrap"><table class="clients">
      <thead><tr><th scope="col">应用</th><th scope="col">状态</th><th scope="col">已记录授权用户</th><th scope="col">有效访问令牌</th></tr></thead>
      <tbody>${clients.map((client) => {
        const game = games.find(([key]) => client.clientId === (key === 'battleship' ? key : key + '-sprout'))
        return `<tr><th scope="row"><span class="app-name">${icon(game?.[2] ?? 'apps')}${escape(client.name || client.clientId)}</span></th>
          <td><span class="status ${client.disabled ? 'banned' : 'active'}">${client.disabled ? '已停用' : '启用'}</span></td>
          <td><span class="mobile-label">已记录授权用户</span>${number(client.authorized)}</td>
          <td><span class="mobile-label">有效访问令牌</span>${number(client.activeTokens)}</td></tr>`
      }).join('') || empty('没有已登记的应用。', 4)}</tbody>
    </table></div>
  </section>`
}

export function auditList(rows, before) {
  const logs = rows.slice(0, pageSize)
  const last = logs.at(-1)
  return `${heading('audit', { before: before && JSON.stringify(before) })}
  <section class="panel"><div class="table-wrap"><table class="audit">
    <thead><tr><th scope="col">操作时间</th><th scope="col">操作</th><th scope="col">用户</th><th scope="col">管理员</th></tr></thead>
    <tbody>${logs.map((log) => `<tr><td class="numeric"><span class="mobile-label">时间</span>${time(log.createdAt)}</td>
      <td><span class="event ${log.action}">${icon(actionIcon[log.action])}${actionLabel[log.action]}</span></td>
      <th scope="row"><span class="mobile-label">用户</span>${log.username ? `<a href="${href({ user: log.userId })}">${escape(log.username)}</a>` : escape(log.userId)}</th>
      <td><span class="mobile-label">管理员</span>${escape(log.actor)}</td></tr>`).join('') || empty('暂无管理员操作。', 4)}</tbody>
  </table></div>
  ${paging('操作记录', logs.length, before && href({ tab: 'audit' }),
    rows.length > pageSize && href({ tab: 'audit', before: JSON.stringify([last.createdAt, last.id]) }),
    ['最新记录', '较早记录'])}
  </section>`
}
