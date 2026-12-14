const accountPages = new Set(['/', '/login', '/consent', '/account/edit'])
const policy =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"

// Cloudflare appends a version under /beacon.min.js/ and posts to same-origin /cdn-cgi/rum.
const beacon = 'https://static.cloudflareinsights.com/beacon.min.js'
const accountPolicy = `${policy}; script-src-elem 'self' ${beacon} ${beacon}/`

export function responseHeaders(pathname, original) {
  const headers = new Headers(original)
  const html = /^text\/html(?:;|$)/i.test(headers.get('Content-Type') || '')
  const analytics = html && accountPages.has(pathname)
  // Keep edge-injected scripts off admin pages, including password recovery screens.
  headers.set('Cache-Control', html && !analytics ? 'no-store, no-transform' : 'no-store')
  headers.set('Content-Security-Policy', analytics ? accountPolicy : policy)
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'no-referrer')
  headers.set('X-Content-Type-Options', 'nosniff')
  return headers
}
