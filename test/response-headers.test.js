import assert from 'node:assert/strict'
import test from 'node:test'
import { responseHeaders } from '../src/response-headers.js'

const html = { 'Content-Type': 'text/html; charset=utf-8' }
const beacon = 'https://static.cloudflareinsights.com/beacon.min.js'

test('account pages allow only the Cloudflare beacon in addition to same-origin scripts', () => {
  for (const path of ['/', '/login', '/consent', '/account/edit']) {
    const headers = responseHeaders(path, html)
    const directives = headers.get('Content-Security-Policy').split('; ')
    assert.ok(directives.includes(`script-src-elem 'self' ${beacon} ${beacon}/`))
    assert.ok(directives.includes("script-src 'self'"))
    assert.ok(directives.includes("connect-src 'self'"))
    assert.ok(directives.includes("default-src 'none'"))
    assert.ok(directives.includes("frame-ancestors 'none'"))
    assert.ok(directives.includes("form-action 'self'"))
    assert.ok(directives.includes("base-uri 'none'"))
    assert.equal(headers.get('Cache-Control'), 'no-store')
    assert.equal(headers.get('Referrer-Policy'), 'no-referrer')
  }
})

test('admin and other HTML keep the original script restrictions and opt out of injection', () => {
  for (const path of ['/admin', '/admin/', '/admin/action', '/other']) {
    const headers = responseHeaders(path, { ...html, 'Referrer-Policy': 'same-origin' })
    const csp = headers.get('Content-Security-Policy')
    assert.doesNotMatch(csp, /cloudflareinsights|script-src-elem/)
    assert.ok(csp.includes("script-src 'self';"))
    assert.equal(headers.get('Cache-Control'), 'no-store, no-transform')
    assert.equal(headers.get('Referrer-Policy'), 'same-origin')
  }
})

test('redirects, assets and API responses do not opt in to analytics', () => {
  for (const [path, type] of [
    ['/', ''],
    ['/account.js', 'text/javascript'],
    ['/account/login', 'application/json'],
  ]) {
    const headers = responseHeaders(path, { 'Content-Type': type })
    assert.doesNotMatch(headers.get('Content-Security-Policy'), /cloudflareinsights/)
    assert.equal(headers.get('Cache-Control'), 'no-store')
    assert.equal(headers.get('X-Content-Type-Options'), 'nosniff')
  }
})
