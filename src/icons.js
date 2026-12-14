// A common 24-unit grid keeps action icons and application marks aligned.
const symbols = {
  edit: '<path d="m15 5 4 4M4 20l5-1L20 8a2.83 2.83 0 0 0-4-4L5 15Z"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  language:
    '<path d="M3 5h12m-6-3v3m3 0c-1 6-5 10-10 12m3-9c1 4 3 6 6 8m1 5 5-13 5 13m-8-4h6"/>',
  theme:
    '<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/>',
  login: '<path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-5-5 5 5-5 5"/>',
  logout: '<path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m-2-8h12m-5-5 5 5-5 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.6 6.2 0 0 1 15 0"/>',
  register:
    '<circle cx="9" cy="8" r="3.8"/><path d="M2.5 20c0-7.8 13-7.8 13 0m3-13v6m-3-3h6"/>',
  lock: '<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  key: '<path d="M10 10a6 6 0 1 1 4 4l-3 3H8v3H3v-4l7-6Z"/><circle cx="16.4" cy="7.6" r="1"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hidden:
    '<path d="m3 3 18 18M6 6.8A16 16 0 0 0 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.1M10.5 5.1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.5M10 10a3 3 0 0 0 4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  cancel: '<path d="m6 6 12 12M18 6 6 18"/>',
  shield:
    '<path d="M12 2c3 2 5 2.7 8 3v6q0 7-8 11-8-4-8-11V5c3-.3 5-1 8-3Z"/><path d="m8.5 12 2.4 2.5 4.8-5"/>',
  ship: '<path d="m3 13 9-3 9 3-2.6 5M3 13l2.6 5M6 12V7h12v5M9 7V4h6v3m-3 3v6M2 20q2.5-2 5 0t5 0q2.5-2 5 0t5 0"/>',
  knight:
    '<path d="M5 21h15M7 18c.5-4 5-4 6-8l-6 3-3-2 5-6-.4-3L12 4c6 1 8 6 6 14Zm2.6-10.5h.1"/>',
  xiangqi:
    '<circle cx="12" cy="12" r="10"/><path d="M6.6 8h10.8M12 5v14M9 6v3m6-3v3M7.8 10.8h8.4v5.3H7.8Zm0 2.65h8.4M6.4 18h11.2" stroke-width="1.35"/>',
}
export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${symbols[name]}</svg>`
}
