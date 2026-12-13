import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { page } from '../src/page.js'
import { avatars, avatarColors, portrait } from '../src/avatars.js'
import { english } from '../src/messages.js'
import { adjectives, nickname } from '../src/names.js'
import {
  avatarOf,
  chessProfile,
  updateProfile,
  validProfile,
  parsePortrait,
  randomProfile,
} from '../src/profile.js'

function profileDb(t) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync('migrations/0001_auth.sql', 'utf8'))
  sql.exec(readFileSync('migrations/0003_profile_mode.sql', 'utf8'))
  sql
    .prepare(
      'INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,0,1,1)',
    )
    .run('a', 'Captain', 'captain@users.yahaha.invalid')
  const db = {
    prepare(statement) {
      const q = sql.prepare(statement)
      return {
        bind(...args) {
          return { first: () => q.get(...args), run: () => ({ meta: q.run(...args) }) }
        },
      }
    },
  }
  return { sql, db }
}

test('generated names use 50 distinct adjectives in each language and follow the avatar', () => {
  assert.equal(adjectives.length, 50)
  for (const en of [true, false]) {
    const names = new Set()
    for (const [zh, english] of adjectives) {
      const prefix = en ? english + ' ' : zh + '的'
      for (const avatar of avatars) {
        const label = en ? avatar.en : avatar.zh
        const name = nickname(label, en, prefix + 'Test', true)
        assert.equal(name, prefix + label)
        assert.ok(name.length <= 32)
        assert.notEqual(nickname(label, en, name), name)
        names.add(name)
      }
    }
    assert.equal(names.size, 1800)
    const initial = randomProfile(en)
    const { avatar, avatarColor } = avatarOf(initial.image)
    assert.ok(names.has(initial.name))
    assert.ok(initial.name.endsWith(en ? ' ' + avatars[avatar].en : '的' + avatars[avatar].zh))
    assert.ok(avatarColor > 0 && avatarColors[avatarColor])
    assert.equal(initial.profileMode, 'default')
  }
})

test('only an explicitly saved guest can replace a fresh registration once', async (t) => {
  const { sql, db } = profileDb(t)
  const start = randomProfile(false)
  const reset = () => sql.prepare('UPDATE user SET name=?,image=?,profileMode=? WHERE id=?')
    .run(start.name, start.image, start.profileMode, 'a')
  const mode = () => sql.prepare('SELECT profileMode FROM user').get().profileMode
  const custom = { name: 'My own name', avatar: 31, avatarColor: 9, profileMode: 'custom' }
  reset()
  const first = await chessProfile(db, 'a', { ...custom, profileMode: 'default' })
  assert.equal(first.name, start.name)
  assert.deepEqual(first, { name: start.name, ...avatarOf(start.image), initialized: true })
  assert.equal(mode(), 'linked')
  assert.deepEqual(await chessProfile(db, 'a', custom), first)
  reset()
  const saved = await chessProfile(db, 'a', custom)
  assert.equal(saved.name, custom.name)
  assert.equal(mode(), 'custom')
  assert.deepEqual(await chessProfile(db, 'a', { ...custom, name: 'Other device' }), saved)
  reset()
  await updateProfile(db, 'a', { name: 'Calm Fox', avatar: 0, profileMode: 'linked' })
  assert.equal((await chessProfile(db, 'a', custom)).name, 'Calm Fox')
  assert.equal(mode(), 'linked')
  assert.ok(!validProfile({ ...custom, profileMode: 'other' }))
})

test('the chess service can initialize a display profile once, never overwrite it or change the login', async (t) => {
  const { sql, db } = profileDb(t)
  const seed = { name: 'Sprout', avatar: 35, avatarColor: 11 }
  assert.equal(await chessProfile(db, 'missing', seed), null)
  assert.deepEqual(await chessProfile(db, 'a'), {
    name: 'Captain',
    avatar: 0,
    avatarColor: 0,
    initialized: false,
  })
  assert.deepEqual(await chessProfile(db, 'a', seed), { ...seed, initialized: true })
  assert.equal(
    sql.prepare('SELECT image FROM user').get().image,
    'https://auth.yahaha.net/avatars/35-11.svg',
  )
  assert.deepEqual(await chessProfile(db, 'a', { name: 'Other', avatar: 4 }), {
    ...seed,
    initialized: true,
  })
  assert.equal(await updateProfile(db, 'a', { name: '  棋手  ', avatar: 5 }), true)
  assert.deepEqual(await chessProfile(db, 'a', seed), {
    name: '棋手',
    avatar: 5,
    avatarColor: 0,
    initialized: true,
  })
  const row = sql.prepare('SELECT email,image FROM user WHERE id=?').get('a')
  assert.equal(row.email, 'captain@users.yahaha.invalid')
  assert.equal(row.image, 'https://auth.yahaha.net/avatars/5.svg')
  assert.ok(portrait(5).includes('🐼'))
  const last = avatars.length - 1
  assert.ok(await updateProfile(db, 'a', { name: '棋手', avatar: last }))
  assert.equal((await chessProfile(db, 'a', seed)).avatar, last)
})

test('only valid names and local avatars can be saved, and names render as plain text', () => {
  for (const name of [' ', 'z'.repeat(33), '\nabc', null, 1, '\u202etest'])
    assert.ok(!validProfile({ name, avatar: 0 }))
  for (const avatar of [-1, avatars.length, 0.5, null, '2', 'https://example.test'])
    assert.ok(!validProfile({ name: 'Case', avatar }))
  const html = page('account', undefined, {
    username: 'captain',
    name: '"><script>test</script>',
    avatar: 2,
  })
  assert.ok(html.includes('&quot;&gt;&lt;script&gt;'))
  assert.ok(!html.includes('<script>test'))
  assert.equal(html.match(/name="avatar"/g).length, avatars.length)
})

test('all avatars have stable URLs, distinct artwork and translated radio labels', () => {
  const last = avatars.length - 1
  const html = page('account', undefined, { avatar: last })
  assert.equal(avatars.length, 36)
  const ids = Array.from(html.matchAll(/name="avatar" value="(\d+)"/g), (match) => Number(match[1]))
  assert.deepEqual(ids, [
    ...Array.from({ length: 24 }, (_, i) => i),
    30, 31, 32, 33, 34, 35,
    24, 25, 26, 27, 28, 29,
  ])
  assert.equal(new Set(avatars.map((_, i) => portrait(i))).size, avatars.length)
  assert.deepEqual(
    avatars.slice(0, 6).map(({ en }) => en),
    ['Fox', 'Frog', 'Penguin', 'Bear', 'Tiger', 'Panda'],
  )
  assert.ok(html.includes(`name="avatar" value="${last}" checked`))
  for (const [id, { zh, en }] of avatars.entries()) {
    assert.ok(validProfile({ name: 'Guest', avatar: id }))
    assert.deepEqual(avatarOf(`https://auth.yahaha.net/avatars/${id}.svg`), {
      avatar: id,
      avatarColor: 0,
    })
    assert.ok(portrait(id).includes(avatars[id].bg))
    assert.equal(english[zh], en)
    assert.ok(html.includes(`aria-label="${zh}"`))
  }
  assert.equal(portrait(avatars.length), undefined)
  assert.equal(avatarOf('https://example.org/avatars/25.svg').avatar, 0)
})

test('avatar and background IDs round-trip independently through the public picture URL', () => {
  assert.equal(avatarColors.length, 12)
  for (const [id, item] of avatars.entries()) {
    const variants = new Set()
    for (const [color, { zh, en, fill }] of avatarColors.entries()) {
      const path = `/avatars/${id}${color ? '-' + color : ''}.svg`
      const pair = { avatar: id, avatarColor: color }
      assert.deepEqual(parsePortrait(path), pair)
      assert.deepEqual(avatarOf('https://auth.yahaha.net' + path), pair)
      assert.ok(validProfile({ name: 'Guest', ...pair }))
      const svg = portrait(id, color)
      assert.ok(svg.includes(item.art) && svg.includes(fill || item.bg))
      assert.equal(english[zh], en)
      variants.add(svg)
    }
    assert.equal(variants.size, avatarColors.length)
  }
  for (const avatarColor of [-1, 0.1, 12, '1', null, '#ff0000'])
    assert.ok(!validProfile({ name: 'Guest', avatar: 1, avatarColor }))
  for (const bad of ['36', '0-0', '2-12', '09-3', '-1', '0-02', '1-#fff', '3-4-5'])
    assert.equal(parsePortrait('/avatars/' + bad + '.svg'), null)
  const html = page('account', undefined, { avatar: 35, avatarColor: 10 })
  assert.equal(html.match(/name="avatarColor"/g).length, 12)
  assert.ok(html.includes('name="avatarColor" value="10" checked'))
  assert.ok(html.includes(portrait(35, 10)))
  assert.equal(html.match(/data-shuffle=/g).length, 2)
})
