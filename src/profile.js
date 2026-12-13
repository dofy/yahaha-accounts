import { avatars, avatarColors } from './avatars.js'
import { nickname } from './names.js'

const origin = 'https://auth.yahaha.net'

export function parsePortrait(path) {
  const match = /^\/avatars\/(0|[1-9]\d*)(?:-([1-9]\d*))?\.svg$/.exec(path)
  if (!match) return null
  const avatar = Number(match[1])
  const avatarColor = Number(match[2] || 0)
  return avatars[avatar] && avatarColors[avatarColor] ? { avatar, avatarColor } : null
}

export function avatarOf(image) {
  const path =
    typeof image === 'string' && image.startsWith(origin)
      ? image.slice(origin.length)
      : ''
  return parsePortrait(path) ?? { avatar: 0, avatarColor: 0 }
}

function url({ avatar, avatarColor }) {
  return origin + '/avatars/' + avatar + (avatarColor ? '-' + avatarColor : '') + '.svg'
}

export function randomProfile(english) {
  const avatar = Math.floor(Math.random() * avatars.length)
  const avatarColor = 1 + Math.floor(Math.random() * (avatarColors.length - 1))
  return {
    name: nickname(english ? avatars[avatar].en : avatars[avatar].zh, english),
    image: url({ avatar, avatarColor }),
    profileMode: 'default',
  }
}

export function validProfile(value) {
  return (
    typeof value?.name === 'string' &&
    !!value.name.trim() &&
    value.name.length <= 32 &&
    (value.profileMode === undefined || ['custom', 'linked', 'default'].includes(value.profileMode)) &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value.name) &&
    Number.isInteger(value.avatar) &&
    value.avatar >= 0 &&
    value.avatar < avatars.length &&
    (value.avatarColor === undefined ||
      (Number.isInteger(value.avatarColor) &&
        value.avatarColor >= 0 &&
        value.avatarColor < avatarColors.length))
  )
}

// The immutable sign-in handle is encoded by accountEmail. Never change it here.
export async function updateProfile(db, id, data, firstOnly = false) {
  if (!validProfile(data)) return false
  // An untouched guest keeps the registration defaults. Close the import window
  // atomically so another device cannot replace the account's display profile.
  if (firstOnly && data.profileMode === 'default') {
    const result = await db
      .prepare("UPDATE user SET profileMode='linked' WHERE id=? AND profileMode='default'")
      .bind(id)
      .run()
    if (result.meta.changes) return true
  }
  const mode = ['default', 'linked'].includes(data.profileMode) ? 'linked' : 'custom'
  const result = await db
    .prepare(
      'UPDATE user SET name=?, image=?, profileMode=?, updatedAt=? WHERE id=?' +
        (firstOnly ? " AND (image IS NULL OR profileMode='default')" : ''),
    )
    .bind(data.name.trim(), url(data), mode, new Date().toISOString(), id)
    .run()
  return result.meta.changes === 1
}

// Only available through the named service binding. Never expose IDs or login details.
export async function chessProfile(db, subject, initial) {
  if (typeof subject !== 'string' || !subject || subject.length > 255) return null
  if (initial) await updateProfile(db, subject, initial, true)
  const user = await db
    .prepare('SELECT name,image,profileMode FROM user WHERE id=?')
    .bind(subject)
    .first()
  if (!user) return null
  return {
    name: user.name,
    ...avatarOf(user.image),
    initialized: !!user.image && user.profileMode !== 'default',
  }
}
