/**
 * A URL from the backend, fit for an `href`: plain http(s) only.
 *
 * Vue does not sanitise URL bindings, so a `javascript:` source URL — a
 * curator's slip, a compromised expert account, a prompt-injected integrator
 * proposal — would run in our origin for whoever clicked "Source". Anything
 * that is not an absolute http(s) URL comes back `undefined`, which hides the
 * link rather than rendering a dead one.
 */
export function safeHref(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) return undefined
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}

/**
 * A link target from the backend that may also be one of our own pages:
 * a root-relative path (`/foodscholar/…`, never `//host` or `/\host`, which
 * browsers read as another host) or an absolute http(s) URL.
 */
export function safeLink(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined
  const trimmed = url.trim()
  if (/^\/(?![/\\])/.test(trimmed)) return trimmed
  return safeHref(trimmed)
}
