import assert from 'node:assert/strict'
import test from 'node:test'
import { page } from '../src/page.js'
import { portrait } from '../src/avatars.js'
import { english } from '../src/messages.js'
import metadata from '../package.json' with { type: 'json' }

const views = ['login', 'account', 'edit', 'consent']

test('all account views use the shared identity and labelled icon buttons', () => {
  for (const view of views) {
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

test('the account home shows the saved profile and app links without edit controls', () => {
  const html = page('account', undefined, {
    username: 'captain',
    name: '海战 <Seven>',
    avatar: 15,
    avatarColor: 9,
  })
  assert.ok(html.includes(portrait(15, 9)))
  assert.match(html, /<h2[^>]*translate="no"[^>]*>海战 &lt;Seven&gt;<\/h2>/)
  assert.match(html, /id="username" translate="no">captain<\/b>/)
  assert.match(html, /href="\/account\/edit">.*编辑资料<\/a>/)
  assert.equal(english.编辑资料, 'Edit profile')
  assert.match(html, /选择应用/)
  assert.match(html, /value="logout"/)
  assert.doesNotMatch(html, /<input|随机|保存资料|\/account\/profile/)
})

test('editing pre-fills the saved profile and offers cancel without submitting', () => {
  const html = page('edit', undefined, { username: 'seven', name: 'Seven', linked: true })
  assert.match(html, /action="\/account\/profile"/)
  assert.match(html, /href="\/">.*取消<\/a>/)
  assert.match(html, /name="nickname"[^>]*data-linked="true" value="Seven"/)
  assert.match(html, /type="submit" value="save"/)
  assert.doesNotMatch(html, /选择应用|退出账号中心/)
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
  for (const view of views) {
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
  for (const view of views) {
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
