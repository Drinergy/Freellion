// Opens the phone's share sheet, or copies the link. Returns what to tell the player.
export async function share(text: string, url: string) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text, url }); return '' }
    await navigator.clipboard.writeText(url)
    return 'Link copied. Send it to a friend.'
  } catch (e) { return (e as Error).name === 'AbortError' ? '' : url }
}
