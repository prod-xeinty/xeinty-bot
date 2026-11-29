export function publicProfileUrl(slug: string) {
  const url = new URL(import.meta.env.BASE_URL + 'profile.html', window.location.origin)
  url.searchParams.set('u', slug)
  return url.href
}
