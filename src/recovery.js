import { hashPassword } from 'better-auth/crypto'
import { digest } from './auth.js'

export async function recoverAccount(db, email, password, oldCode, newCode) {
  const oldHash = await digest(oldCode)
  const eligible = `email=? AND recoveryHash=? AND bannedAt IS NULL
    AND (resetExpiresAt IS NULL OR resetExpiresAt > ?)`
  const owner = 'SELECT id FROM user WHERE ' + eligible
  if (!(await db.prepare(owner).bind(email, oldHash, Date.now()).first())) return 'invalid'

  const passwordHash = await hashPassword(password)
  const recoveryHash = await digest(newCode)
  const now = Date.now()
  const [, user] = await db.batch([
    db.prepare(
      "UPDATE account SET password=? WHERE providerId='credential' AND userId IN (" + owner + ')',
    ).bind(passwordHash, email, oldHash, now),
    db.prepare(
      'UPDATE user SET recoveryHash=?, resetExpiresAt=NULL WHERE ' + eligible,
    ).bind(recoveryHash, email, oldHash, now),
  ])
  return user.meta.changes ? 'ok' : 'invalid'
}
