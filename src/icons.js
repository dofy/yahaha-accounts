// A common 24-unit grid keeps action icons and application marks aligned.
const symbols = {
  book: '<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/>',
  history: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 6 0 0 1 14 0M16 5a3.5 3.5 0 0 1 0 6.5M18 15a6 6 0 0 1 4 5"/>',
  reports: '<path d="M3 3v18h18M8 16v-5m5 5V5m5 11V8"/>',
  audit: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
  games: '<path d="M8 5h8q4 0 5 5l1 6a3 3 0 0 1-5 3l-3-3h-4l-3 3a3 3 0 0 1-5-3l1-6q1-5 5-5Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2.9-2h.1"/>',
  status: '<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  refresh: '<path d="M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6M4 14a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/>',
  session: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3m-4 0h8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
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
