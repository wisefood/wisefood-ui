/**
 * Deadlines for API calls.
 *
 * A gateway that hangs instead of refusing (a slow deploy, a locked table, a
 * starved worker) gives `fetch` nothing to fail on: the promise just waits,
 * and so does every spinner and every page that awaits it, until the ingress
 * gives up two minutes later. A deadline turns that hang into an error the
 * page already knows how to show.
 */

/** Reads and deletes: a page is waiting on them. */
export const DEFAULT_READ_TIMEOUT_MS = 30_000
/** Writes. Some start model work on the server, so they get longer. */
export const DEFAULT_WRITE_TIMEOUT_MS = 60_000
/** Known-slow calls: a model answering in one piece, an extraction, a summary. */
export const SLOW_REQUEST_TIMEOUT_MS = 120_000

/** The error a timed-out request throws: the same shape the recipe and FoodChat clients use. */
export interface RequestTimeoutError {
  message: string
  status: 408
  code: 'TIMEOUT'
}

export function requestTimeoutError(timeoutMs: number): RequestTimeoutError {
  return {
    message: `The service did not answer within ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
    status: 408,
    code: 'TIMEOUT'
  }
}

export function isRequestTimeout(error: unknown): error is RequestTimeoutError {
  return (error as { code?: string } | null)?.code === 'TIMEOUT'
}

export interface Deadline {
  /** Pass to `fetch`. Aborts when the deadline passes or the caller's own signal aborts. */
  signal: AbortSignal
  /** True once the deadline itself fired (as opposed to the caller cancelling). */
  timedOut: () => boolean
  /** Stop the clock, e.g. once a stream's headers are in and the body may take as long as it likes. */
  clear: () => void
}

/**
 * A signal that aborts after `timeoutMs`, or as soon as `callerSignal` does.
 *
 * Built by hand rather than with `AbortSignal.any`/`AbortSignal.timeout`,
 * which older Safari versions still in use at kiosks do not have. A
 * `timeoutMs` of 0 or less means no deadline: only the caller can cancel.
 */
export function startDeadline(timeoutMs: number, callerSignal?: AbortSignal | null): Deadline {
  const controller = new AbortController()
  let fired = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const onCallerAbort = () => controller.abort(callerSignal?.reason)

  if (callerSignal?.aborted) {
    controller.abort(callerSignal.reason)
  } else {
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true })
  }

  if (timeoutMs > 0 && !controller.signal.aborted) {
    timer = setTimeout(() => {
      fired = true
      controller.abort()
    }, timeoutMs)
  }

  return {
    signal: controller.signal,
    timedOut: () => fired,
    clear: () => {
      if (timer) clearTimeout(timer)
      timer = null
      callerSignal?.removeEventListener('abort', onCallerAbort)
    }
  }
}

/**
 * `fetch` with a deadline, for the one-off calls that do not go through a
 * shared client. A timeout rejects with a `RequestTimeoutError`; a caller's
 * own abort still rejects with the browser's `AbortError`.
 */
export async function fetchWithDeadline(
  input: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_READ_TIMEOUT_MS
): Promise<Response> {
  const deadline = startDeadline(timeoutMs, init.signal)
  try {
    return await fetch(input, { ...init, signal: deadline.signal })
  } catch (error) {
    if (deadline.timedOut()) throw requestTimeoutError(timeoutMs)
    throw error
  } finally {
    deadline.clear()
  }
}
