import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { SignJWT, generateKeyPair } from 'jose'
import test from 'node:test'
import { accountReport, changeAccount, userPage } from '../src/admin-data.js'
import { handleAdmin } from '../src/admin.js'
import { gameRecords, gameReport, recordOptions } from '../src/admin-games.js'
import { gamesPage, recordsPage, userDetails } from '../src/admin-page.js'
import { accountService, digest } from '../src/auth.js'
import { gameSessionAllowed } from '../src/game-sessions.js'
import { recoverAccount } from '../src/recovery.js'

const origin = 'https://auth.example.test'
const issuer = 'https://example.cloudflareaccess.com'
const auditor = 'admin@example.test'
const env = {
  ADMIN_ACCESS_AUD: 'admin-tests',
  ADMIN_ACCESS_ISSUER: issuer,
  ADMIN_EMAIL: auditor,
}
const now = Date.UTC(2026, 11, 13, 12)
const moment = new Date(now).toISOString()
const later = new Date(now + 3600000).toISOString()

async function database(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  for (const migration of [
    '0001_auth.sql', '0002_first_party_clients.sql', '0003_profile_mode.sql',
    '0004_account_admin.sql', '0005_game_session_revocation.sql',
  ]) sqlite.exec(await readFile(new URL('../migrations/' + migration, import.meta.url), 'utf8'))
  return { db: binding(sqlite), sqlite }
}

function binding(sqlite) {
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      function bind(...values) {
        return {
          all: () => ({ results: statement.all(...values) }),
          first: () => statement.get(...values),
          run: () => ({ meta: { changes: statement.run(...values).changes } }),
          reader: /^(SELECT|WITH)/i.test(sql),
        }
      }
      return { ...bind(), bind }
    },
    async batch(statements) {
      sqlite.exec('BEGIN')
      try {
        const results = statements.map((statement) => statement.reader ? statement.all() : statement.run())
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
}

function user(sqlite, id, email, name) {
  sqlite.prepare(`INSERT INTO user (id, email, name, emailVerified, createdAt, updatedAt, recoveryHash)
    VALUES (?, ?, ?, 0, ?, ?, 'old-hash')`).run(id, email + '@users.yahaha.invalid', name, moment, moment)
}

test('the admin routes require the correct signed Access identity and same-origin writes', async (t) => {
  const { db, sqlite } = await database(t)
  user(sqlite, 'sample', 'captain', '<img onerror=alert(1)>')
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const token = (email, audience = env.ADMIN_ACCESS_AUD, expiry = '20m', signingKey = privateKey) =>
    new SignJWT({ email }).setProtectedHeader({ alg: 'RS256' }).setIssuer(issuer)
      .setAudience(audience).setSubject('sample-access-identity').setExpirationTime(expiry).sign(signingKey)
  const request = (path, token, extra = {}) => handleAdmin(new Request(origin + path, {
    ...extra,
    headers: { ...extra.headers, ...(token ? { 'Cf-Access-Jwt-Assertion': token } : {}) },
  }), { ...env, DB: db }, origin, { css: '', filters: '' }, publicKey)
  assert.equal((await request('/admin', null, { headers: { 'Cf-Access-Authenticated-User-Email': auditor } })).status, 403)
  assert.equal((await request('/admin/style.css')).status, 403)
  assert.equal((await request('/admin/filters.js')).status, 403)
  assert.equal((await request('/admin?tab=games')).status, 403)
  assert.equal((await request('/admin?tab=games&game=chess&view=lessons')).status, 403)
  assert.equal((await request('/admin', await token('ordinary@example.test'))).status, 403)
  assert.equal((await request('/admin', await token(auditor, 'different-app'))).status, 403)
  assert.equal((await request('/admin', await token(auditor, env.ADMIN_ACCESS_AUD, '-20m'))).status, 403)
  const otherKey = (await generateKeyPair('RS256')).privateKey
  assert.equal((await request('/admin', await token(auditor, env.ADMIN_ACCESS_AUD, '20m', otherKey))).status, 403)
  const session = await token(auditor)
  const detailsPath = '/admin?tab=games&game=chess'
  for (const bad of ['&user=', '&user=unknown', '&page=-4', '&view=bad', '&filter=constructor'])
    assert.equal((await request(detailsPath + bad, session)).status, 404)
  const personal = await (await request(detailsPath + '&user=sample&q=captain', session)).text()
  assert.match(personal, /未接入/)
  assert.ok(personal.includes('href="/admin?user=sample&amp;q=captain"'))
  const list = await request('/admin?q=captain', session)
  assert.equal(list.status, 200)
  const page = await list.text()
  assert.match(page, /&lt;img onerror=alert\(1\)&gt;/)
  assert.doesNotMatch(page, /<img onerror=/)
  assert.match(page, /role="combobox"[^>]+aria-label="账号状态"/)
  assert.match(page, /src="\/admin\/filters.js"/)
  assert.ok(page.includes(`© ${new Date().getFullYear()} Seven`))
  const filtered = await (await request('/admin?status=reset', session)).text()
  assert.match(filtered, /data-value="reset" aria-selected="true"/)
  assert.match(filtered, /清空筛选/)
  const games = await (await request('/admin?tab=games', session)).text()
  assert.match(games, /未接入/)
  assert.ok(games.includes('href="/admin?tab=games" aria-current="page"'))
  assert.equal((await request('/admin?tab=reports', session)).status, 200)
  assert.ok(page.includes('href="/admin?user=sample&amp;q=captain"'))
  const fromList = await request('/admin?user=sample&q=captain&status=active', session)
  assert.ok((await fromList.text()).includes('class="back" href="/admin?q=captain&amp;status=active"'))
  const confirm = await request('/admin?user=sample&action=reset', session)
  assert.equal(confirm.headers.get('Referrer-Policy'), 'same-origin')
  const details = await request('/admin?user=sample', session)
  assert.equal(details.headers.get('Referrer-Policy'), null)
  assert.match(await details.text(), /游戏数据/)
  const post = (source, action) => request('/admin/action', session, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(source === undefined ? {} : { Origin: source }),
    },
    body: new URLSearchParams({ user: 'sample', action }),
  })
  assert.equal((await post('https://different.example.test', 'ban')).status, 403)
  assert.equal((await post('null', 'reset')).status, 403)
  assert.equal((await post(undefined, 'reset')).status, 403)
  assert.equal((await post(origin, 'ban')).status, 303)
  assert.equal((await post(origin, 'reset')).status, 409)
  assert.equal((await post(origin, 'unban')).status, 303)
  const reset = await (await post(origin, 'reset')).text()
  const code = reset.match(/value="([a-f0-9]{40})"/)?.[1]
  assert.ok(code)
  const audit = await (await request('/admin?tab=audit', session)).text()
  assert.match(audit, /发起密码重置/)
  assert.ok(!audit.includes(code))
})

test('ban and reset revoke account sessions and tokens without restoring them on unban', async (t) => {
  const { db, sqlite } = await database(t)
  user(sqlite, 'sample', 'captain', 'Captain')
  const session = () => sqlite.prepare(`INSERT INTO session
    (id, expiresAt, token, createdAt, updatedAt, userId) VALUES ('session', ?, 'session-token', ?, ?, 'sample')`)
    .run(later, moment, moment)
  session()
  sqlite.prepare(`INSERT INTO oauthAccessToken (id, token, clientId, sessionId, userId, expiresAt, createdAt, scopes)
    VALUES ('access', 'access-token', 'battleship', 'session', 'sample', ?, ?, 'openid profile')`).run(later, moment)
  assert.equal((await accountReport(db, now)).summary.sessions, 1)
  assert.deepEqual(await changeAccount(db, 'sample', auditor, 'ban', now), { resetCode: null })
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM session').get().n, 0)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM oauthAccessToken').get().n, 0)
  assert.throws(session, /Account login is blocked/)
  assert.equal(await changeAccount(db, 'sample', auditor, 'ban', now), null)
  await changeAccount(db, 'sample', auditor, 'unban', now)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM session').get().n, 0)
  session()
  const { resetCode } = await changeAccount(db, 'sample', auditor, 'reset', now)
  const record = sqlite.prepare('SELECT recoveryHash, resetExpiresAt FROM user WHERE id=?').get('sample')
  assert.equal(record.recoveryHash, await digest(resetCode))
  assert.equal(record.resetExpiresAt, now + 30 * 60 * 1000)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM session').get().n, 0)
  assert.throws(session, /Account login is blocked/)
  const stats = await accountReport(db, now)
  assert.equal(stats.summary.resets, 1)
  assert.equal(stats.summary.actions, 3)
  assert.equal(stats.days.at(-1).total, 1)
  assert.equal(stats.clients.length, 3)
})

test('user search escapes wildcard characters and paginates equal registration times', async (t) => {
  const { db, sqlite } = await database(t)
  for (let i = 0; i < 44; i++) user(sqlite, 'user' + i, 'captain' + i, i === 0 ? '100% Captain' : 'Captain')
  assert.equal((await userPage(db, { q: '%', status: 'all' })).users.length, 1)
  const first = await userPage(db, { q: '', status: 'all' })
  const last = first.users.at(-1)
  assert.equal(first.users.length, 40)
  assert.equal(first.next, true)
  const second = await userPage(db, { q: '', status: 'all', before: [last.registered, last.id] })
  assert.equal(second.users.length, 4)
  assert.equal(new Set([...first.users, ...second.users].map(({ id }) => id)).size, 44)
  const next = second.users[0]
  const returned = await userPage(db, { q: '', status: 'all', after: [next.registered, next.id] })
  assert.deepEqual(returned.users, first.users)
})

test('game sessions stay revoked after unban and after password recovery', async (t) => {
  const { db, sqlite } = await database(t)
  user(sqlite, 'captain', 'captain', 'Captain')
  user(sqlite, 'guest', 'guest', 'Another account')
  const original = Date.now() - 1000
  assert.equal(await gameSessionAllowed(db, 'captain', original), true)
  await changeAccount(db, 'captain', auditor, 'ban')
  const cutoff = () => sqlite.prepare('SELECT gameSessionsRevokedAt AS stamp FROM user WHERE id=?')
    .get('captain').stamp
  const afterBan = cutoff() + 1
  assert.equal(await gameSessionAllowed(db, 'captain', afterBan), false)
  await changeAccount(db, 'captain', auditor, 'unban')
  assert.equal(await gameSessionAllowed(db, 'captain', original), false)
  assert.equal(await gameSessionAllowed(db, 'captain', afterBan), true)
  const { resetCode } = await changeAccount(db, 'captain', auditor, 'reset')
  assert.equal(await gameSessionAllowed(db, 'captain', cutoff() + 1), false)
  const replacement = randomBytes(20).toString('hex')
  assert.equal(await recoverAccount(db, 'captain@users.yahaha.invalid', randomBytes(24).toString('hex'), resetCode, replacement), 'ok')
  assert.equal(await gameSessionAllowed(db, 'captain', original), false)
  assert.equal(await gameSessionAllowed(db, 'captain', cutoff()), false)
  assert.equal(await gameSessionAllowed(db, 'captain', cutoff() + 1), true)
  assert.equal(await gameSessionAllowed(db, 'guest', original), true)
  assert.equal(await gameSessionAllowed(db, 'missing', original), false)
})

test('an admin recovery code replaces the old password once, and cannot be used after expiry', async (t) => {
  const { db, sqlite } = await database(t)
  const auth = accountService({ DB: sqlite, AUTH_SECRET: randomBytes(48).toString('hex'), AUTH_ORIGIN: origin })
  const email = 'captain@users.yahaha.invalid'
  const oldPassword = randomBytes(24).toString('hex')
  const newPassword = randomBytes(24).toString('hex')
  const request = (action, options) => auth.handler(new Request(origin + '/api/auth/' + action + '/email', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'cf-connecting-ip': '192.0.2.1' },
    body: JSON.stringify({ email, ...options }),
  }))
  assert.equal((await request('sign-up', { name: 'Captain', password: oldPassword })).status, 200)
  const { id } = sqlite.prepare('SELECT id FROM user WHERE email=?').get(email)
  const expired = await changeAccount(db, id, auditor, 'reset', Date.now() - 31 * 60000)
  const newCode = randomBytes(20).toString('hex')
  assert.equal(await recoverAccount(db, email, newPassword, expired.resetCode, newCode), 'invalid')
  const { resetCode } = await changeAccount(db, id, auditor, 'reset')
  assert.equal(await recoverAccount(db, email, newPassword, resetCode, newCode), 'ok')
  assert.equal(await recoverAccount(db, email, oldPassword, resetCode, expired.resetCode), 'invalid')
  assert.equal((await request('sign-in', { password: oldPassword })).status, 401)
  assert.equal((await request('sign-in', { password: newPassword })).status, 200)
})

test('game rollups keep chess variants separate and count a shared battle only once', async (t) => {
  const chess = new DatabaseSync(':memory:')
  const battle = new DatabaseSync(':memory:')
  t.after(() => { chess.close(); battle.close() })
  chess.exec(`CREATE TABLE games (owner TEXT, variant TEXT, kind TEXT);
    CREATE TABLE training_stats (owner TEXT, lesson TEXT, completed_at INTEGER);`)
  const owner = (id) => createHash('sha256')
    .update(JSON.stringify(['https://auth.yahaha.net/api/auth', id])).digest('base64url')
  const save = chess.prepare('INSERT INTO games VALUES (?, ?, ?)')
  save.run(owner('one'), 'chess', 'computer')
  save.run(owner('two'), 'chess', 'record')
  save.run(owner('one'), 'xiangqi', 'friend')
  const learn = chess.prepare('INSERT INTO training_stats VALUES (?, ?, ?)')
  learn.run(owner('one'), 'board', 0)
  learn.run(owner('one'), 'x-board', now)
  learn.run(owner('two'), 'board', now)
  battle.exec(`CREATE TABLE results (game TEXT, subject TEXT, won INTEGER);
    INSERT INTO results VALUES ('a','one',1),('a','two',0),('b','two',1);`)
  chess.exec('PRAGMA query_only = ON')
  battle.exec('PRAGMA query_only = ON')
  const sources = { CHESS_DB: binding(chess), BATTLESHIP_DB: binding(battle) }
  const all = await gameReport(sources)
  assert.ok(gamesPage(all).includes('href="/admin?tab=games&amp;game=chess&amp;view=lessons"'))
  assert.equal(all.chess.players, 2)
  assert.equal(all.chess.saves, 2)
  assert.equal(all.chess.records, 1)
  assert.equal(all.chess.started, 2)
  assert.equal(all.chess.completed, 1)
  assert.equal(all.xiangqi.friends, 1)
  assert.equal(all.xiangqi.completed, 1)
  assert.equal(all.battleship.matches, 2)
  assert.equal(all.battleship.players, 2)
  assert.equal(all.battleship.results, 3)
  const stats = await gameReport(sources, 'one')
  assert.equal(stats.chess.saves, 1)
  assert.equal(stats.chess.computer, 1)
  assert.equal(stats.chess.records, 0)
  assert.equal(stats.chess.completed, 0)
  assert.equal(stats.xiangqi.completed, 1)
  assert.equal(stats.battleship.wins, 1)
  assert.equal(stats.battleship.losses, 0)
  const profile = { id: 'one', name: 'One', email: 'one@example.test', registered: 42 }
  const html = userDetails(profile, { games: stats })
  assert.ok(html.includes('href="/admin?tab=games&amp;game=chess&amp;user=one&amp;view=lessons"'))
  assert.match(html, /100\.0%/)
  assert.ok(!html.includes(owner('one')))
  const none = await gameReport(sources, 'other')
  assert.equal(none.battleship.matches, 0)
  assert.doesNotMatch(gamesPage(none), /未接入|读取失败|NaN|undefined/)
})

test('unavailable game sources are distinct from zero and do not affect other reports', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`CREATE TABLE results (game TEXT, subject TEXT, won INTEGER);
    INSERT INTO results VALUES ('a','one',1);`)
  const broken = { batch() { throw Error('private failure') }, prepare() {} }
  const partial = await gameReport({ CHESS_DB: broken, BATTLESHIP_DB: binding(db) })
  assert.equal(partial.battleship.matches, 1)
  assert.match(gamesPage(partial), /读取失败/)
  assert.doesNotMatch(gamesPage(partial), /private failure/)
  assert.match(gamesPage(await gameReport({})), /未接入/)
})

test('read-only match and lesson details preserve scope, ordering and the Sprout curriculum', async (t) => {
  const { db, sqlite } = await database(t)
  user(sqlite, 'one', 'captain', 'Player')
  user(sqlite, 'two', 'crew', 'Second')
  const chess = new DatabaseSync(':memory:')
  t.after(() => chess.close())
  chess.exec(`CREATE TABLE games (owner TEXT, game TEXT, variant TEXT, kind TEXT, side TEXT, level INTEGER,
      started INTEGER, updated INTEGER, moves TEXT, resigned INTEGER, winner TEXT, start_fen TEXT);
    CREATE TABLE training_stats (owner TEXT, lesson TEXT, errors INTEGER, completed_at INTEGER);
    CREATE TABLE lesson_progress (owner TEXT, lesson TEXT, line TEXT, updated INTEGER);`)
  const owner = id => createHash('sha256')
    .update(JSON.stringify(['https://auth.yahaha.net/api/auth', id])).digest('base64url')
  const save = chess.prepare("INSERT INTO games VALUES (?,?,?,?,'w',1,?,?,?,0,?,?)")
  save.run(owner('one'), 'a', 'chess', 'friend', now, now + 1000, '["e4","e5","<img>"]', 'w', null)
  save.run(owner('two'), 'b', 'chess', 'computer', now, now, '["d4"]', null, null)
  save.run(owner('one'), 'c', 'xiangqi', 'record', now, now, '[]', null, 'test position')
  function lesson(id, key, line, done) {
    chess.prepare('INSERT INTO training_stats VALUES (?,?,2,?)').run(owner(id), key, done)
    chess.prepare('INSERT INTO lesson_progress VALUES (?,?,?,?)').run(owner(id), key, JSON.stringify(line), now)
  }
  lesson('one', 'board', ['h1'], 0)
  lesson('one', 'xo-greed', [], now)
  lesson('two', 'x-board', [], 0)
  lesson('two', 'x-mate1-0', ['a1a2'], now)
  for (let i = 0; i < 20; i++) lesson('two', 'unknown-' + i, [], now)
  chess.exec('PRAGMA query_only = ON')
  sqlite.exec('PRAGMA query_only = ON')
  const sources = { DB: db, CHESS_DB: binding(chess) }
  const account = { id: 'one', email: 'captain@example.test' }
  const read = async (params, user) => {
    const options = recordOptions(new URLSearchParams(params))
    const data = await gameRecords(sources, options, user)
    assert.ok(!data.unavailable)
    const html = recordsPage(data, options, user)
    assert.ok(!html.includes(owner('one')) && !html.includes(owner('two')))
    assert.doesNotMatch(html, /<img>|NaN|undefined/)
    return { ...data, html }
  }
  const matches = await read('game=chess')
  assert.equal(matches.rows.length, 2)
  assert.match(matches.html, /captain/)
  assert.match(matches.html, /crew/)
  assert.match(matches.html, /白方胜/)
  assert.match(matches.html, /&lt;img&gt;/)
  const single = await read('game=chess', account)
  assert.equal(single.rows.length, 1)
  assert.doesNotMatch(single.html, /crew|d4/)
  assert.equal((await read('game=chess&filter=computer', account)).rows.length, 0)
  assert.match((await read('game=xiangqi&filter=record')).html, /test position/)
  const summary = await gameReport(sources, 'one')
  assert.equal(summary.xiangqi.completed, 1)
  assert.equal(summary.chess.started, 1)
  const studying = await read('game=chess&view=lessons&filter=studying', account)
  assert.match(studying.html, /认识棋盘/)
  assert.match(studying.html, /1 \/ 3 步/)
  assert.match(studying.html, /答错 2 次/)
  const solved = await read('game=xiangqi&view=lessons&filter=completed', account)
  assert.match(solved.html, /开局应变/)
  assert.match(solved.html, /1 \/ 1 步/)
  const legacy = await read('game=xiangqi&view=lessons&filter=completed')
  assert.match(legacy.html, /双车 · 杀局 1/)
  assert.match(legacy.html, /一步杀 · 旧版/)
  const first = await read('game=chess&view=lessons')
  const second = await read('game=chess&view=lessons&page=2')
  assert.ok(first.next && !second.next)
  assert.match(first.html, /下一页/)
  assert.match(second.html, /上一页/)
  assert.equal(new Set([...first.rows, ...second.rows].map(row => row.lesson)).size, 21)
  chess.exec("PRAGMA query_only = OFF; UPDATE games SET moves='null' WHERE game='a'; PRAGMA query_only = ON")
  const opts = recordOptions(new URLSearchParams('game=chess'))
  assert.match(recordsPage(await gameRecords(sources, opts), opts), /读取失败/)
})

test('Battleship details group both seats, tolerate a missing account and isolate personal results', async (t) => {
  const { db, sqlite } = await database(t)
  user(sqlite, 'one', 'captain', 'Player')
  const battle = new DatabaseSync(':memory:')
  t.after(() => battle.close())
  battle.exec(`CREATE TABLE results (game TEXT, subject TEXT, won INTEGER, PRIMARY KEY(subject,game));
    INSERT INTO results VALUES ('abc12345','one',1),('abc12345','missing-id',0),('def54321','missing-id',1);
    PRAGMA query_only = ON;`)
  const opts = recordOptions(new URLSearchParams('game=battleship'))
  assert.equal(recordOptions(new URLSearchParams('game=battleship&view=lessons')), null)
  const sources = { DB: db, BATTLESHIP_DB: binding(battle) }
  const all = await gameRecords(sources, opts)
  assert.equal(all.rows.length, 2)
  const page = recordsPage(all, opts)
  assert.match(page, /captain/)
  assert.match(page, /未匹配账号/)
  assert.doesNotMatch(page, /missing-id|课程进度/)
  const personal = await gameRecords(sources, opts, { id: 'one' })
  assert.equal(personal.rows.length, 1)
  assert.deepEqual(personal.rows[0].players, [{ subject: 'one', won: 1 }])
  assert.match(recordsPage(await gameRecords({}, opts), opts), /未接入/)
})
