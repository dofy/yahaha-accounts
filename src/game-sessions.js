export async function gameSessionAllowed(db, subject, startedAt) {
  if (
    typeof subject !== 'string' || !subject || subject.length > 255 ||
    !Number.isSafeInteger(startedAt) || startedAt < 0
  ) return false
  const account = await db.prepare(
    `SELECT 1 FROM user WHERE id=? AND bannedAt IS NULL AND resetExpiresAt IS NULL
      AND (gameSessionsRevokedAt=0 OR gameSessionsRevokedAt < ?)`,
  ).bind(subject, startedAt).first()
  return Boolean(account)
}
