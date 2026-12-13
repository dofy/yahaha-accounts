import assert from 'node:assert/strict'
import { createHash, randomBytes, webcrypto } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { accountService } from '../src/auth.js'

test('one account signs into all registered clients with single-use PKCE codes', async () => {
  const db = new DatabaseSync(':memory:')
  try {
    for (const file of ['0001_auth.sql', '0002_first_party_clients.sql', '0003_profile_mode.sql', '0004_account_admin.sql']) {
      db.exec(
        await readFile(
          new URL('../migrations/' + file, import.meta.url),
          'utf8',
        ),
      )
    }
    const origin = 'https://auth.example.test'
    const issuer = origin + '/api/auth'
    const auth = accountService({
      DB: db,
      AUTH_SECRET: randomBytes(48).toString('hex'),
      AUTH_ORIGIN: origin,
    })
    const signup = await auth.handler(
      new Request(issuer + '/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify({
          name: 'Test Captain',
          image: 'https://auth.yahaha.net/avatars/2.svg',
          email: 'captain@example.test',
          password: randomBytes(24).toString('hex'),
        }),
      }),
    )
    assert.equal(signup.status, 200)
    const cookie = signup.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')
    const discovery = await (
      await auth.handler(
        new Request(issuer + '/.well-known/openid-configuration'),
      )
    ).json()
    assert.equal(discovery.issuer, issuer)
    let subject, accessToken
    for (const [client, site] of [
      ['battleship', 'battleship'],
      ['chess-sprout', 'chess'],
      ['xiangqi-sprout', 'xiangqi'],
    ]) {
      const redirect = 'https://' + site + '.yahaha.net/auth/callback'
      const verifier = randomBytes(32).toString('base64url'),
        state = crypto.randomUUID(),
        nonce = crypto.randomUUID()
      const authorize = new URL(discovery.authorization_endpoint)
      authorize.search = new URLSearchParams({
        client_id: client,
        redirect_uri: redirect,
        scope: 'openid profile',
        response_type: 'code',
        state,
        nonce,
        code_challenge: createHash('sha256')
          .update(verifier)
          .digest('base64url'),
        code_challenge_method: 'S256',
      })
      const response = await auth.handler(
        new Request(authorize, {
          headers: { Cookie: cookie, Accept: 'text/html' },
        }),
      )
      const redirectTarget =
        response.headers.get('Location') || (await response.json()).url
      const target = new URL(redirectTarget)
      assert.equal(target.origin + target.pathname, redirect)
      assert.equal(target.searchParams.get('iss'), issuer)
      assert.equal(target.searchParams.get('state'), state)
      const exchange = () =>
        auth.handler(
          new Request(discovery.token_endpoint, {
            method: 'POST',
            body: new URLSearchParams({
              client_id: client,
              grant_type: 'authorization_code',
              redirect_uri: redirect,
              code_verifier: verifier,
              code: target.searchParams.get('code'),
            }),
          }),
        )
      const tokens = await (await exchange()).json()
      assert.ok(tokens.id_token)
      accessToken = tokens.access_token
      const [header, body, signature] = tokens.id_token.split('.')
      const { alg, kid } = JSON.parse(Buffer.from(header, 'base64url'))
      assert.equal(alg, 'ES256')
      const jwks = await (
        await auth.handler(new Request(discovery.jwks_uri))
      ).json()
      const key = await webcrypto.subtle.importKey(
        'jwk',
        jwks.keys.find((key) => key.kid === kid),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify'],
      )
      assert.ok(
        await webcrypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' },
          key,
          Buffer.from(signature, 'base64url'),
          Buffer.from(header + '.' + body),
        ),
      )
      const claims = JSON.parse(Buffer.from(body, 'base64url'))
      assert.equal(claims.iss, issuer)
      assert.equal(claims.aud, client)
      assert.equal(claims.nonce, nonce)
      assert.ok(claims.exp > Date.now() / 1000)
      subject ??= claims.sub
      assert.equal(claims.sub, subject)
      const profile = await (
        await auth.handler(
          new Request(discovery.userinfo_endpoint, {
            headers: { Authorization: 'Bearer ' + tokens.access_token },
          }),
        )
      ).json()
      assert.equal(profile.sub, subject)
      assert.equal(profile.sub, db.prepare('SELECT id FROM user').get().id)
      assert.equal(profile.name, 'Test Captain')
      assert.equal(profile.picture, 'https://auth.yahaha.net/avatars/2.svg')
      assert.equal((await exchange()).status, 400)
    }
    db.prepare('UPDATE user SET bannedAt=? WHERE id=?').run(Date.now(), subject)
    const revoked = await auth.handler(new Request(discovery.userinfo_endpoint, {
      headers: { Authorization: 'Bearer ' + accessToken },
    }))
    assert.equal(revoked.ok, false)
  } finally {
    db.close()
  }
})
