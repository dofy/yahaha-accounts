import assert from 'node:assert/strict'
import test from 'node:test'
import { page } from '../src/page.js'
import metadata from '../package.json' with { type: 'json' }

test('all account views use the shared identity and labelled icon buttons', () => {
  for (const view of ['login', 'account', 'consent']) {
    const html = page(view)
    assert.match(html, /rel="icon"[^>]*href="\/favicon.svg"/)
    assert.match(html, /src="\/logo.svg"/)
    assert.match(html, /href="\/account.css"/)
    assert.ok(html.includes(`© ${new Date().getFullYear()} Seven`))
    assert.ok(html.includes('Powered by <a href="https://yahaha.net/"'))
    assert.ok(html.includes(`<samp>v${metadata.version}</samp>`))
    assert.doesNotMatch(html, /rel="manifest"|serviceWorker|\/sw\.js/)
    for (const [, attrs, inner] of html.matchAll(
      /<button\b([^>]*)>([\s\S]*?)<\/button>/g,
    )) {
      assert.match(inner, /<svg[^>]*aria-hidden="true"/)
      assert.ok(attrs.includes('aria-label=') || inner.replace(/<[^>]*>/g, '').trim())
    }
    if (view !== 'login') assert.doesNotMatch(html, /name="password"|name="oldCode"/)
  }
})

test('credentials start without recovery fields and use the correct autocomplete hints', () => {
  const html = page('login')
  assert.match(html, /id="old" hidden/)
  assert.match(html, /name="oldCode"[^>]*disabled/)
  assert.match(html, /id="backup" hidden/)
  assert.match(html, /name="saved"[^>]*disabled/)
  assert.match(html, /autocomplete="current-password"/)
  assert.doesNotMatch(html, /name="newCode"/)
})

test('only registered client and callback pairs get a destination label', () => {
  const params = new URLSearchParams({
    client_id: 'xiangqi-sprout',
    redirect_uri: 'https://xiangqi.yahaha.net/auth/callback',
  })
  assert.match(page('login', params), /登录后返回中国象棋/)
  assert.match(page('consent', params), /允许中国象棋获取/)
  params.set('redirect_uri', 'https://elsewhere.example/callback')
  assert.doesNotMatch(page('login', params), /登录后返回|elsewhere.example/)
  params.set('client_id', '<b>Untrusted<\/b>')
  assert.doesNotMatch(page('consent', params), /Untrusted/)
})

test('preferences are available outside the credential form on every page', () => {
  for (const view of ['login', 'consent', 'account']) {
    const html = page(view)
    assert.ok(
      html.indexOf('/preferences.js') > 0 &&
        html.indexOf('/preferences.js') < html.indexOf('/account.css'),
    )
    for (const key of ['language', 'theme']) {
      assert.ok(html.indexOf('data-preference="' + key + '"') > html.indexOf('</form>'))
    }
  }
})

test('themed pickers on all account screens have labelled options outside the form', () => {
  for (const view of ['login', 'consent', 'account']) {
    const html = page(view)
    assert.doesNotMatch(html, /<select\b/)
    const footer = html.split('</form>')[1]
    for (const key of ['language', 'theme']) {
      assert.ok(footer.includes('aria-controls="pick-' + key + '"'))
      assert.ok(footer.includes('id="pick-' + key + '"'))
    }
    assert.equal(footer.match(/role="option"/g).length, 6)
  }
})
