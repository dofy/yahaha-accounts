import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { page } from '../src/page.js'
import { chessProfile, updateProfile, validProfile, portrait } from '../src/profile.js'

test('the chess service can initialize a display profile once, never overwrite it or change the login', async (t) => {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync('migrations/0001_auth.sql', 'utf8'))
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
  const seed = { name: 'Sprout', avatar: 3 }
  assert.equal(await chessProfile(db, 'missing', seed), null)
  assert.deepEqual(await chessProfile(db, 'a'), {
    name: 'Captain',
    avatar: 0,
    initialized: false,
  })
  assert.deepEqual(await chessProfile(db, 'a', seed), { ...seed, initialized: true })
  assert.deepEqual(await chessProfile(db, 'a', { name: 'Other', avatar: 4 }), {
    ...seed,
    initialized: true,
  })
  assert.equal(await updateProfile(db, 'a', { name: '  棋手  ', avatar: 5 }), true)
  assert.deepEqual(await chessProfile(db, 'a', seed), {
    name: '棋手',
    avatar: 5,
    initialized: true,
  })
  const row = sql.prepare('SELECT email,image FROM user WHERE id=?').get('a')
  assert.equal(row.email, 'captain@users.yahaha.invalid')
  assert.equal(row.image, 'https://auth.yahaha.net/avatars/5.svg')
  assert.ok(portrait(5).includes('🐼'))
})

test('only valid names and local avatars can be saved, and names render as plain text', () => {
  for (const name of [' ', 'z'.repeat(33), '\nabc', null, 1, '\u202etest'])
    assert.ok(!validProfile({ name, avatar: 0 }))
  for (const avatar of [-1, 6, 0.5, null, '2', 'https://example.test'])
    assert.ok(!validProfile({ name: 'Case', avatar }))
  const html = page('account', undefined, {
    username: 'captain',
    name: '"><script>test</script>',
    avatar: 2,
  })
  assert.ok(html.includes('&quot;&gt;&lt;script&gt;'))
  assert.ok(!html.includes('<script>test'))
  assert.equal(html.match(/type="radio"/g).length, 6)
})
