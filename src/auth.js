import { betterAuth } from 'better-auth'
import { jwt } from 'better-auth/plugins'
import { oauthProvider } from '@better-auth/oauth-provider'
import { minPasswordLength, maxPasswordLength } from './password.js'

export const accountEmail = (name) =>
  name.toLowerCase() + '@users.yahaha.invalid'
export const usernamePattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,31}$/
export async function digest(value) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
  )
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}

export function accountService(env) {
  const origin = env.AUTH_ORIGIN || 'https://auth.yahaha.net'
  return betterAuth({
    baseURL: origin,
    secret: env.AUTH_SECRET,
    database: env.DB,
    emailAndPassword: {
      enabled: true,
      minPasswordLength,
      maxPasswordLength,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      additionalFields: {
        recoveryHash: { type: 'string', required: false, returned: false },
        profileMode: { type: 'string', required: false },
      },
    },
    rateLimit: { enabled: true, storage: 'database' },
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    plugins: [
      jwt({
        jwt: { issuer: origin + '/api/auth' },
        jwks: { keyPairConfig: { alg: 'ES256' } },
      }),
      oauthProvider({
        loginPage: '/login',
        consentPage: '/consent',
        scopes: ['openid', 'profile'],
        grantTypes: ['authorization_code'],
        allowDynamicClientRegistration: false,
      }),
    ],
  })
}
