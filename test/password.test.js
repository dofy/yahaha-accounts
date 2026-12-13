import assert from 'node:assert/strict'
import test from 'node:test'
import { english } from '../src/messages.js'
import { page } from '../src/page.js'
import { validPasswordLength } from '../src/password.js'

test('account endpoints accept passwords from 6 to 128 characters', () => {
  for (const length of [5, 6, 12, 128, 129]) {
    assert.equal(validPasswordLength('a'.repeat(length)), length >= 6 && length <= 128)
  }
  for (const input of [null, 123456, { length: 6 }]) {
    assert.equal(validPasswordLength(input), false)
  }
})

test('the shared password field and both translations show the same limits', () => {
  const field = page('login').match(/<input id="password"[^>]*>/)[0]
  assert.match(field, /minlength="6"/)
  assert.match(field, /maxlength="128"/)
  const hint = field.match(/data-hint="([^"]+)"/)[1]
  assert.equal(hint, '请设置 6–128 位密码')
  assert.equal(english[hint], 'Use 6–128 characters')
})
