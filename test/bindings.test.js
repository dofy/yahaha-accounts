import assert from 'node:assert/strict'
import test from 'node:test'
import config from '../cloudflare.config.ts'

test('only main on Workers Builds automatically binds the two existing game databases', (t) => {
  const original = process.env
  t.after(() => { process.env = original })
  process.env = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }
  const bindings = () => config({ mode: 'production' }).worker.env
  assert.deepEqual(bindings().CHESS_DB, { type: 'd1', name: 'chess-sprout', id: undefined })
  assert.deepEqual(bindings().BATTLESHIP_DB, { type: 'd1', name: 'battleship-game', id: undefined })

  process.env.WORKERS_CI_BRANCH = 'preview'
  assert.ok(!bindings().CHESS_DB && !bindings().BATTLESHIP_DB)
  process.env = { WORKERS_CI_BRANCH: 'main', BATTLESHIP_D1_ID: 'test-db' }
  assert.equal(bindings().CHESS_DB, undefined)
  assert.equal(bindings().BATTLESHIP_DB.id, 'test-db')
})
