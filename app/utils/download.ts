/**
 * Hand something already in memory to the browser as a file.
 *
 * The console's exports are fetched with the reviewer's token (a link cannot
 * carry one) and then saved from here; a conversation read on screen is saved
 * the same way, from the copy the page already holds, so taking it away is
 * not a second read of it.
 */
export function saveBlob(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // After the click has been handled: revoking in the same tick cancels the
  // download in Safari.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function saveText(text: string, filename: string, type = 'text/plain'): void {
  saveBlob(new Blob([text], { type: `${type};charset=utf-8` }), filename)
}

/** Copy text, and say whether it worked: a clipboard can be refused. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
