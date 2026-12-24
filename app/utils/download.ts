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

/**
 * A tab opened inside the click (so popup blockers allow it) and pointed at
 * its destination once that is known — a presigned or blob URL that takes a
 * request to get.
 *
 * `window.open('', '_blank', 'noopener')` returns null by specification, so
 * the handle the old code kept was always null: every "Open" left an empty
 * tab behind plus a second one with the file, and a failure could not close
 * the empty one. Open without `noopener` and cut the opener by hand instead:
 * the new page still gets no handle on ours.
 */
export function openPendingTab(): { go: (url: string) => void, close: () => void } {
  const popup = typeof window === 'undefined' ? null : window.open('', '_blank')
  if (popup) popup.opener = null
  return {
    go(url: string) {
      if (popup && !popup.closed) popup.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    },
    close() {
      popup?.close()
    }
  }
}
