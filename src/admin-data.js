import { digest } from './auth.js'

export const pageSize = 40
const columns = `id, name, email, image, unixepoch(createdAt) AS registered, bannedAt, resetExpiresAt,
  (SELECT count(*) FROM session WHERE userId = user.id AND unixepoch(expiresAt) > unixepoch()) AS sessions`
const registrationOrder = 'unixepoch(createdAt) DESC, id DESC'
const counts = `count(*) AS users, count(bannedAt) AS banned,
  count(CASE WHEN bannedAt IS NULL AND resetExpiresAt IS NOT NULL THEN 1 END) AS resets`

export function userCounts(db) {
  return db.prepare(`SELECT ${counts},
    count(CASE WHEN unixepoch(createdAt) >= unixepoch() - 7 * 86400 THEN 1 END) AS recent
    FROM user`).first()
}

export async function userPage(db, { q, status, before, after }) {
  const search = '%' + q.replace(/[\\%_]/g, '\\$&') + '%'
  const condition = `(? = '' OR substr(email, 1, instr(email, '@') - 1) LIKE ? ESCAPE '\\'
    OR name LIKE ? ESCAPE '\\' OR id = ?)
    AND (? = 'all' OR (? = 'banned' AND bannedAt IS NOT NULL)
      OR (? = 'active' AND bannedAt IS NULL AND resetExpiresAt IS NULL)
      OR (? = 'reset' AND bannedAt IS NULL AND resetExpiresAt IS NOT NULL))`
  const cursor = before ?? after
  const order = after ? 'unixepoch(createdAt) ASC, id ASC' : registrationOrder
  const comparison = after ? '>' : '<'
  const values = [q, search, search, q, status, status, status, status]
  if (cursor) values.push(...cursor)
  const { results } = await db.prepare(
    `SELECT ${columns} FROM user WHERE ${condition}
       ${cursor ? `AND (unixepoch(createdAt), id) ${comparison} (?, ?)` : ''}
       ORDER BY ${order} LIMIT ${pageSize + 1}`,
  ).bind(...values).all()
  const users = results.slice(0, pageSize)
  if (after) users.reverse()
  return {
    users,
    previous: after ? results.length > pageSize : Boolean(before),
    next: after ? true : results.length > pageSize,
  }
}

export function adminUser(db, id) {
  return db.prepare(`SELECT ${columns} FROM user WHERE id = ?`).bind(id).first()
}

export function auditPage(db, before) {
  return db.prepare(
    `SELECT log.id, log.actor, log.action, log.userId, log.createdAt,
        substr(user.email, 1, instr(user.email, '@') - 1) AS username
      FROM adminAudit log LEFT JOIN user ON user.id = log.userId
      ${before ? 'WHERE (log.createdAt, log.id) < (?, ?)' : ''}
      ORDER BY log.createdAt DESC, log.id DESC LIMIT ${pageSize + 1}`,
  ).bind(...(before ?? [])).all()
}

export async function accountReport(db, now = Date.now()) {
  const seconds = Math.floor(now / 1000)
  const month = 30 * 86400
  const startOfDay = seconds - seconds % 86400
  const [summary, daily, clients] = await db.batch([
    db.prepare(`SELECT
      ${counts},
      (SELECT count(*) FROM session WHERE unixepoch(expiresAt) > ?) AS sessions,
      (SELECT count(DISTINCT userId) FROM session WHERE unixepoch(expiresAt) > ?) AS signedIn,
      (SELECT count(*) FROM adminAudit WHERE createdAt >= ?) AS actions
      FROM user`).bind(seconds, seconds, now - month * 1000),
    db.prepare(`SELECT date(unixepoch(createdAt), 'unixepoch') AS day, count(*) AS total
      FROM user WHERE unixepoch(createdAt) >= ?
      GROUP BY day ORDER BY day`).bind(startOfDay - 29 * 86400),
    db.prepare(`WITH usage AS (
      SELECT clientId, userId, 0 AS live FROM oauthConsent
      UNION ALL
      SELECT clientId, userId, 1 AS live FROM oauthAccessToken WHERE unixepoch(expiresAt) > ?
    )
    SELECT client.clientId, client.name, client.disabled,
      count(DISTINCT CASE WHEN usage.live = 0 THEN usage.userId END) AS authorized,
      count(CASE WHEN usage.live = 1 THEN 1 END) AS activeTokens
    FROM oauthClient client LEFT JOIN usage ON usage.clientId = client.clientId
    GROUP BY client.clientId ORDER BY client.name, client.clientId`).bind(seconds),
  ])
  const totals = new Map(daily.results.map(({ day, total }) => [day, total]))
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = new Date((startOfDay - (29 - i) * 86400) * 1000).toISOString().slice(0, 10)
    return { day, total: totals.get(day) ?? 0 }
  })
  return { summary: summary.results[0], days, clients: clients.results }
}

const changes = {
  ban: { filter: 'bannedAt IS NULL', update: 'bannedAt = ?' },
  unban: { filter: 'bannedAt IS NOT NULL', update: 'bannedAt = NULL' },
  reset: { filter: 'bannedAt IS NULL', update: 'recoveryHash = ?, resetExpiresAt = ?' },
}

export const adminActions = Object.keys(changes)
export const resetLifetime = 30 * 60 * 1000

export async function changeAccount(db, id, actor, action, now = Date.now()) {
  const { filter, update } = changes[action]
  const auditId = crypto.randomUUID()
  const resetCode = action === 'reset'
    ? Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) =>
        byte.toString(16).padStart(2, '0')).join('')
    : null
  const values = {
    ban: [now],
    unban: [],
    reset: resetCode ? [await digest(resetCode), now + resetLifetime] : [],
  }[action]
  const [audit] = await db.batch([
    db.prepare(`INSERT INTO adminAudit (id, actor, action, userId, createdAt)
      SELECT ?, ?, ?, id, ? FROM user WHERE id = ? AND ${filter}`)
      .bind(auditId, actor, action, now, id),
    db.prepare(`UPDATE user SET ${update}
      WHERE id = ? AND EXISTS (SELECT 1 FROM adminAudit WHERE id = ?)`)
      .bind(...values, id, auditId),
  ])
  return audit.meta.changes ? { resetCode } : null
}
