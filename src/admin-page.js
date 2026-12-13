import { escape } from './page.js'
import { pageSize } from './admin-data.js'

const f = new Intl.NumberFormat('zh-CN')
const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
})
const time = (value) => value ? date.format(value) : '—'
const number = (value) => f.format(value ?? 0)
const username = (user) => user.email.split('@')[0]
const href = (query) => {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value))
  return escape('/admin' + (params.size ? '?' + params : ''))
}
const statusLabel = { all: '全部状态', active: '正常', banned: '已封禁', reset: '待重置密码' }
const actionLabel = { ban: '封禁账号', unban: '解封账号', reset: '发起密码重置' }
const actionDescription = {
  ban: '封禁会阻止账号登录，并撤销账号中心的有效会话和授权令牌。',
  unban: '解封后，此账号可以重新登录。需要重置密码的账号仍须完成重置。',
  reset: '此操作会撤销账号中心的会话和授权令牌，并生成一枚 30 分钟内有效的恢复码。用户需要用它设置新密码。',
}

export function adminPage(actor, tab, content, title) {
  const tabs = { users: '用户', reports: '数据报表', audit: '操作记录' }
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title || tabs[tab])} · Yahaha 账号后台</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/admin/style.css"></head>
<body>
<header class="top"><div class="shell masthead">
  <a class="brand" href="/admin"><img src="/logo.svg" alt="" width="32" height="32"><strong>Yahaha</strong><span>账号后台</span></a>
  <div class="identity"><span>${escape(actor)}</span><a href="/cdn-cgi/access/logout">退出</a></div>
</div></header>
<div class="shell">
  <nav class="tabs" aria-label="账号后台">${Object.entries(tabs).map(([key, label]) =>
    `<a href="${href({ tab: key === 'users' ? '' : key })}"${key === tab ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
  <main>${content}</main>
</div>
</body></html>`
}

function status(user) {
  const key = user.bannedAt ? 'banned' : user.resetExpiresAt ? 'reset' : 'active'
  return `<span class="status ${key}">${statusLabel[key]}</span>`
}

export function userList({ users, previous, next }, { q, status: current }) {
  const cursor = (user) => JSON.stringify([user.registered ?? 0, user.id])
  const base = { q, status: current === 'all' ? '' : current }
  return `<h1>用户</h1>
<form class="filters" method="get" action="/admin">
  <label class="search">搜索用户<input type="search" name="q" value="${escape(q)}" maxlength="100" placeholder="用户名、昵称或用户 ID"></label>
  <label>账号状态<select name="status">${Object.entries(statusLabel).map(([key, label]) =>
    `<option value="${key}"${key === current ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
  <button type="submit">搜索</button>
</form>
<div class="table-wrap"><table class="users-table">
  <thead><tr><th scope="col">用户名</th><th scope="col">昵称</th><th scope="col">状态</th><th scope="col">注册时间</th></tr></thead>
  <tbody>${users.map((user) => `<tr>
    <th scope="row"><a href="${href({ user: user.id })}">${escape(username(user))}</a><small class="mobile-date numeric">注册于 ${time(user.registered * 1000)}</small></th>
    <td>${escape(user.name)}</td><td>${status(user)}</td><td class="numeric">${time(user.registered * 1000)}</td>
  </tr>`).join('') || '<tr><td colspan="4" class="empty">没有符合条件的用户。</td></tr>'}</tbody>
</table></div>
<nav class="paging" aria-label="用户分页">
  ${previous ? `<a href="${href({ ...base, after: users.length && cursor(users[0]) })}">上一页</a>` : ''}
  ${next && users.length ? `<a href="${href({ ...base, before: cursor(users.at(-1)) })}">下一页</a>` : ''}
</nav>`
}

export function userDetails(user, { action, notice, resetCode } = {}) {
  const change = user.bannedAt ? 'unban' : 'ban'
  return `<a class="back" href="/admin">返回用户列表</a>
<h1>${escape(username(user))}</h1>
<dl class="details">
  <div><dt>昵称</dt><dd>${escape(user.name)}</dd></div>
  <div><dt>状态</dt><dd>${status(user)}</dd></div>
  <div><dt>用户 ID</dt><dd class="numeric">${escape(user.id)}</dd></div>
  <div><dt>注册时间</dt><dd>${time(user.registered * 1000)}</dd></div>
  ${user.bannedAt ? `<div><dt>封禁时间</dt><dd>${time(user.bannedAt)}</dd></div>` : ''}
  ${user.resetExpiresAt ? `<div><dt>恢复码到期时间</dt><dd>${time(user.resetExpiresAt)}</dd></div>` : ''}
</dl>
${notice ? `<p role="status" class="notice">${escape(notice)}</p>` : ''}
${resetCode ? `<section class="notice"><h2>新恢复码</h2>
  <p>请把恢复码私下交给该用户。用户可在登录页选择「忘记密码？」设置新密码。离开此页后无法再次查看。</p>
  <label>一次性恢复码<input readonly value="${escape(resetCode)}" class="numeric" autocomplete="off" spellcheck="false"></label>
</section>` : ''}
${action ? `<section class="confirmation"><h2>${actionLabel[action]}</h2>
  <p>${actionDescription[action]}</p>
  <form class="actions" method="post" action="/admin/action">
    <input type="hidden" name="user" value="${escape(user.id)}">
    <input type="hidden" name="action" value="${action}">
    <button type="submit" class="${action === 'unban' ? '' : 'danger'}">确认${actionLabel[action]}</button>
    <a href="${href({ user: user.id })}">取消</a>
  </form>
</section>` : `<div class="actions">
  <a class="button ${change === 'ban' ? 'danger' : ''}" href="${href({ user: user.id, action: change })}">${actionLabel[change]}</a>
  ${user.bannedAt ? '' : `<a class="button secondary" href="${href({ user: user.id, action: 'reset' })}">${actionLabel.reset}</a>`}
</div>`}`
}

export function reportPage({ summary, days, clients }) {
  const metrics = [
    ['用户总数', summary.users], ['已封禁', summary.banned], ['待重置密码', summary.resets],
    ['有有效会话的用户', summary.signedIn], ['有效会话', summary.sessions], ['过去 30 天管理操作', summary.actions],
  ]
  const ceiling = Math.max(1, ...days.map(({ total }) => total))
  return `<h1>数据报表</h1>
<dl class="metrics">${metrics.map(([name, total]) =>
    `<div><dt>${name}</dt><dd>${number(total)}</dd></div>`).join('')}</dl>
<section class="report"><h2>近 30 天注册</h2>
  <p>${number(days.reduce((sum, { total }) => sum + total, 0))} 个新账号，按 UTC 日期统计</p>
  <ol class="chart" aria-hidden="true">${days.map(({ day, total }) =>
    `<li title="${day} · ${total}"><meter min="0" max="${ceiling}" value="${total}"></meter></li>`).join('')}</ol>
  <div class="axis numeric" aria-hidden="true"><span>${days[0].day}</span><span>${days.at(-1).day}</span></div>
  <details><summary>查看每日数据</summary>
    <div class="table-wrap"><table><thead><tr><th scope="col">日期（UTC）</th><th scope="col">新账号</th></tr></thead>
      <tbody>${[...days].reverse().map(({ day, total }) =>
        `<tr><th scope="row" class="numeric">${day}</th><td>${number(total)}</td></tr>`).join('')}</tbody>
    </table></div>
  </details>
</section>
<section class="report"><h2>OAuth 应用</h2>
  <div class="table-wrap"><table>
    <thead><tr><th scope="col">应用</th><th scope="col">状态</th><th scope="col">已记录授权用户</th><th scope="col">有效访问令牌</th></tr></thead>
    <tbody>${clients.map((client) => `<tr><th scope="row">${escape(client.name || client.clientId)}</th>
      <td>${client.disabled ? '已停用' : '启用'}</td><td>${number(client.authorized)}</td><td>${number(client.activeTokens)}</td>
    </tr>`).join('') || '<tr><td colspan="4" class="empty">没有已登记的应用。</td></tr>'}</tbody>
  </table></div>
  <p>第一方应用可跳过授权确认，已记录授权用户数仅统计保存的授权记录。</p>
</section>`
}

export function auditList(rows, isPaged) {
  const logs = rows.slice(0, pageSize)
  const last = logs.at(-1)
  return `<h1>操作记录</h1><div class="table-wrap"><table>
  <thead><tr><th scope="col">时间</th><th scope="col">操作</th><th scope="col">用户</th><th scope="col">管理员</th></tr></thead>
  <tbody>${logs.map((log) => `<tr><td class="numeric">${time(log.createdAt)}</td><td>${actionLabel[log.action]}</td>
    <th scope="row">${log.username ? `<a href="${href({ user: log.userId })}">${escape(log.username)}</a>` : escape(log.userId)}</th>
    <td>${escape(log.actor)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">暂无管理员操作。</td></tr>'}</tbody>
</table></div>
<nav class="paging" aria-label="操作记录分页">
  ${isPaged ? `<a href="${href({ tab: 'audit' })}">最新记录</a>` : ''}
  ${rows.length > pageSize ? `<a href="${href({ tab: 'audit', before: JSON.stringify([last.createdAt, last.id]) })}">较早记录</a>` : ''}
</nav>`
}
