export const avatars = ['🦊', '🐸', '🐧', '🐻', '🐯', '🐼']
const backgrounds = ['#ffe5ac', '#ccedd6', '#d8e9fa', '#f6d6c0', '#ffe6ab', '#d2eced']
const url = (index) => 'https://auth.yahaha.net/avatars/' + index + '.svg'
export const avatarOf = (image) =>
  Math.max(
    0,
    avatars.findIndex((_, i) => url(i) === image),
  )
export function portrait(index) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="40" fill="${backgrounds[index]}"/><text x="40" y="57" text-anchor="middle" font-size="48">${avatars[index]}</text></svg>`
}

export function validProfile(value) {
  return (
    typeof value?.name === 'string' &&
    !!value.name.trim() &&
    value.name.length <= 32 &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value.name) &&
    Number.isInteger(value.avatar) &&
    value.avatar >= 0 &&
    value.avatar < avatars.length
  )
}

// The immutable sign-in handle is encoded by accountEmail. Never change it here.
export async function updateProfile(db, id, data, firstOnly = false) {
  if (!validProfile(data)) return false
  const result = await db
    .prepare(
      'UPDATE user SET name=?, image=?, updatedAt=? WHERE id=?' +
        (firstOnly ? ' AND image IS NULL' : ''),
    )
    .bind(data.name.trim(), url(data.avatar), new Date().toISOString(), id)
    .run()
  return result.meta.changes === 1
}

// Only available through the named service binding. Never expose IDs or login details.
export async function chessProfile(db, subject, initial) {
  if (typeof subject !== 'string' || !subject || subject.length > 255) return null
  if (initial) await updateProfile(db, subject, initial, true)
  const user = await db
    .prepare('SELECT name,image FROM user WHERE id=?')
    .bind(subject)
    .first()
  if (!user) return null
  return { name: user.name, avatar: avatarOf(user.image), initialized: !!user.image }
}
