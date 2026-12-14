import { bindings, defineConfig, exports } from 'cf/config'

function gameDatabases() {
  // Workers Builds deploys main with the existing D1 names. Other environments opt in by ID.
  const production = process.env.WORKERS_CI === '1' && process.env.WORKERS_CI_BRANCH === 'main'
  const chess = process.env.CHESS_SPROUT_D1_ID || undefined
  const battle = process.env.BATTLESHIP_D1_ID || undefined
  return {
    ...(production || chess ? { CHESS_DB: bindings.d1({ id: chess, name: 'chess-sprout' }) } : {}),
    ...(production || battle ? { BATTLESHIP_DB: bindings.d1({ id: battle, name: 'battleship-game' }) } : {}),
  }
}

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'yahaha-accounts',
    domains: ['auth.yahaha.net'],
    entrypoint: './src/index.js',
    exports: { ChessProfiles: exports.worker() },
    compatibilityDate: '2026-12-13',
    compatibilityFlags: ['nodejs_compat'],
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      DB: bindings.d1({
        id: process.env.YAHAHA_ACCOUNTS_D1_ID,
        name: 'yahaha-accounts',
      }),
      ...gameDatabases(),
      // cf dev reads .dev.vars only for declared secret bindings.
      ...(mode === 'development' ? { AUTH_ORIGIN: bindings.secret() } : {}),
      AUTH_SECRET: bindings.secret(),
      ADMIN_ACCESS_ISSUER: bindings.secret(),
      ADMIN_ACCESS_AUD: bindings.secret(),
      ADMIN_EMAIL: bindings.secret(),
      ATTEMPTS: bindings.rateLimit({
        namespace: '7106531',
        simple: { limit: 15, period: 60 },
      }),
    },
  },
}))
