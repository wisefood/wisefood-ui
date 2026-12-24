/**
 * Whether this browser may record anything about the person using it.
 *
 * Decided by the person, not by the platform: the consent store sets it from
 * their analytics answer, and nothing else may. Until that answer is known it
 * is `false`, so nothing is tracked before consent — no page views, no device
 * report, no clicks, no page speed, no error reports, no session id in
 * `localStorage` and no `X-Client-Session` header. Saying no, or withdrawing
 * later, switches all of it off again and forgets the session id.
 *
 * Module-level and dependency-free on purpose: the session helper, the
 * telemetry queue, the capture flags and both ingest clients all ask, and some
 * of them run where no Pinia store or component exists. The gateway enforces
 * the same rule on its side, for any client that does not ask.
 */

type Listener = (allowed: boolean) => void

let allowed = false
const listeners = new Set<Listener>()

/** True only once this person has agreed to analytics. */
export function analyticsAllowed(): boolean {
  return allowed
}

/** Set by the consent store when the answer is loaded, given or withdrawn. */
export function setAnalyticsAllowed(next: boolean): void {
  const value = next === true
  if (value === allowed) return
  allowed = value
  for (const listener of listeners) {
    try {
      listener(allowed)
    } catch {
      // One subscriber failing must not stop the others hearing a withdrawal.
    }
  }
}

/** Called whenever the answer changes. Returns an unsubscribe function. */
export function onAnalyticsAllowedChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
