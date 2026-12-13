import { createRemoteJWKSet, jwtVerify } from 'jose'

let remoteKeys

export async function administrator(request, env, keys) {
  const issuer = env.ADMIN_ACCESS_ISSUER
  const audience = env.ADMIN_ACCESS_AUD
  const allowed = env.ADMIN_EMAIL?.trim().toLowerCase()
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || !allowed || !token)
    return null

  try {
    if (!keys && remoteKeys?.issuer !== issuer) {
      remoteKeys = {
        issuer,
        resolve: createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs')),
      }
    }
    const { payload } = await jwtVerify(token, keys ?? remoteKeys.resolve, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub', 'email'],
    })
    return typeof payload.email === 'string' && payload.email.toLowerCase() === allowed
      ? allowed
      : null
  } catch {
    return null
  }
}
