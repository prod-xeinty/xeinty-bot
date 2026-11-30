export function publicProfileUrl(slug: string) {
  const url = new URL(import.meta.env.BASE_URL + 'profile.html', window.location.origin)
  url.searchParams.set('u', slug)
  return url.href
}

export function telegramProfileUrl(slug: string) {
  return 'https://t.me/xeintybot?startapp=u_' + encodeURIComponent(slug)
}

export function profileFromStart(value: string | undefined) {
  return /^u_([a-z0-9][a-z0-9_-]{2,29})$/i.exec(value ?? '')?.[1]?.toLowerCase()
}
