// Only the page is sent. The full address can hold a login token after Google login, or a challenge ID.
const pageOnly = <T extends { url: string }>(event: T): T => {
  const { origin, pathname } = new URL(event.url)
  return { ...event, url: origin + pathname }
}

// Vercel Web Analytics. Vercel serves the script itself, so it exists only on the deployed site.
export function countVisits() {
  Object.assign(window, { vaq: [['beforeSend', pageOnly]] })
  const script = document.createElement('script')
  script.src = '/_vercel/insights/script.js'
  document.head.append(script)
}
