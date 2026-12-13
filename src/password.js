export const minPasswordLength = 6
export const maxPasswordLength = 128

export function validPasswordLength(password) {
  return (
    typeof password === 'string' &&
    password.length >= minPasswordLength &&
    password.length <= maxPasswordLength
  )
}
