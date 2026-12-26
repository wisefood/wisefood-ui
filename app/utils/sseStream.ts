import { requestTimeoutError } from '~/utils/requestTimeout'

/**
 * A reader for the POST server-sent-event streams of the WiseFood APIs.
 *
 * EventSource cannot send an Authorization header, so the caller opens the
 * response with its own authenticated `fetch` and this reads the body. The
 * framing follows FoodScholar's reader, so that one can move here later.
 */
export interface SseEvent {
  event: string
  data: Record<string, unknown>
}

/** One frame ("event: name\ndata: {...}"). Comment lines are keep-alives. */
export function parseSseFrame(frame: string): SseEvent | null {
  let event = ''
  const dataLines: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith(':')) continue
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (!event || !dataLines.length) return null
  try {
    return { event, data: JSON.parse(dataLines.join('\n')) }
  } catch {
    return null
  }
}

/**
 * Open a stream and yield its events.
 *
 * The connection is closed when `signal` aborts, when nothing (not even a
 * keep-alive) arrives for `idleTimeoutMs`, which also covers the wait for the
 * response to start (408 TIMEOUT), and when the caller stops reading early.
 */
export async function* readSse(
  open: (signal: AbortSignal) => Promise<Response>,
  options: { signal?: AbortSignal, idleTimeoutMs?: number } = {}
): AsyncGenerator<SseEvent> {
  const idleTimeoutMs = options.idleTimeoutMs ?? 30_000
  const controller = new AbortController()
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  // The reader is cancelled as well as the signal: the shared API client stops
  // listening to the caller's signal once the response headers are in.
  const hangUp = () => {
    controller.abort()
    reader?.cancel().catch(() => {})
  }
  const throwIfHungUp = () => {
    if (controller.signal.aborted) throw new DOMException('Stream closed', 'AbortError')
  }
  if (options.signal?.aborted) hangUp()
  else options.signal?.addEventListener('abort', hangUp, { once: true })

  let idleTimer: ReturnType<typeof setTimeout> | null = null
  let idleFired = false
  const armIdle = () => {
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      idleFired = true
      hangUp()
    }, idleTimeoutMs)
  }

  let finished = false
  try {
    throwIfHungUp()
    armIdle()
    const response = await open(controller.signal)
    reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      throwIfHungUp()
      const { done, value } = await reader.read()
      throwIfHungUp()
      if (done) break
      armIdle()
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n')
      let frameEnd = buffer.indexOf('\n\n')
      while (frameEnd >= 0) {
        const parsed = parseSseFrame(buffer.slice(0, frameEnd))
        buffer = buffer.slice(frameEnd + 2)
        if (parsed) yield parsed
        frameEnd = buffer.indexOf('\n\n')
      }
    }
    const tail = parseSseFrame(buffer)
    finished = true
    if (tail) yield tail
  } catch (error) {
    if (idleFired) throw requestTimeoutError(idleTimeoutMs)
    throw error
  } finally {
    if (idleTimer) clearTimeout(idleTimer)
    options.signal?.removeEventListener('abort', hangUp)
    if (!finished) hangUp()
    reader?.releaseLock()
  }
}
