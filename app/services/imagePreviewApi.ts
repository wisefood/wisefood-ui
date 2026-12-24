/**
 * Signed links for the gateway's recipe-image previews.
 *
 * `/images/preview` downscales an external recipe photo (1-2 MB at the
 * source) to a cached WebP of a few dozen KB. It used to be open to anyone;
 * the gateway now serves it only with a bearer token or a signed link
 * (GW-2). A card's `<img>` cannot send a token, so the UI asks
 * `POST /images/preview/sign` for links, which work without one for about a
 * day:
 *
 * - one request per page of cards, not per card: requests made in the same
 *   moment are batched, up to the gateway's 60 sources per call;
 * - each link is remembered until shortly before it expires, so scrolling
 *   back, paging and revisiting cost nothing;
 * - tolerant: a gateway without the endpoint (404/405) gets the old
 *   unsigned link for the rest of the visit, and any other failure does the
 *   same for that batch. A card whose preview fails falls back to the
 *   original image by itself.
 */
import wisefoodRestApi from './wisefoodRestApi'
import { useAuthStore } from '~/stores/auth'
import { getWisefoodRestApiUrl } from '~/utils/runtimeConfig'

interface SignedPreview {
  src: string
  w: number
  exp: number
  sig: string
  query: string
}

interface Pending {
  src: string
  width: number
  resolve: (url: string) => void
}

/** The gateway's limit per sign request. */
const MAX_PER_BATCH = 60
/** Long enough for every card of one render to join the batch. */
const BATCH_DELAY_MS = 20
/** Re-sign this long before a link expires. */
const EXPIRY_MARGIN_S = 15 * 60

const signed = new Map<string, { url: string, exp: number }>()
const queue: Pending[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null
let signingUnsupported = false

const keyOf = (src: string, width: number) => `${width} ${src}`

/** The gateway signs the URL without its fragment; so is the cache key. */
const normalise = (src: string) => src.trim().split('#', 1)[0] ?? ''

export function unsignedPreviewUrl(src: string, width: number): string {
  return `${getWisefoodRestApiUrl()}/images/preview?src=${encodeURIComponent(src)}&w=${width}`
}

async function signBatch(batch: Pending[]) {
  const width = batch[0]!.width
  const sources = [...new Set(batch.map(item => item.src))]
  let previews: SignedPreview[] = []

  try {
    const result = await wisefoodRestApi.post<{ previews?: SignedPreview[] }>(
      '/images/preview/sign',
      { sources, w: width },
      { timeoutMs: 15_000 }
    )
    previews = Array.isArray(result?.previews) ? result.previews : []
  } catch (error) {
    const status = (error as { status?: number } | null)?.status
    // A gateway from before signed links: keep using the open endpoint.
    if (status === 404 || status === 405) signingUnsupported = true
  }

  const base = getWisefoodRestApiUrl()
  previews.forEach((preview, index) => {
    const source = sources[index]
    if (!source || typeof preview?.query !== 'string' || !preview.query) return
    signed.set(keyOf(source, width), { url: `${base}/images/preview?${preview.query}`, exp: Number(preview.exp) || 0 })
  })

  for (const item of batch) {
    item.resolve(signed.get(keyOf(item.src, width))?.url ?? unsignedPreviewUrl(item.src, width))
  }
}

function flush() {
  flushTimer = null
  // One width per request: the signature covers it.
  const byWidth = new Map<number, Pending[]>()
  for (const item of queue.splice(0)) {
    const list = byWidth.get(item.width) ?? []
    list.push(item)
    byWidth.set(item.width, list)
  }
  for (const items of byWidth.values()) {
    for (let start = 0; start < items.length; start += MAX_PER_BATCH) {
      void signBatch(items.slice(start, start + MAX_PER_BATCH))
    }
  }
}

/**
 * The preview URL to put in an `<img>` for an external https image: signed
 * when the gateway signs, unsigned otherwise. Never rejects.
 */
export function previewUrlFor(src: string, width: number): Promise<string> {
  const source = normalise(src)
  if (!import.meta.client || !source) return Promise.resolve(unsignedPreviewUrl(source, width))

  const cached = signed.get(keyOf(source, width))
  if (cached && cached.exp - EXPIRY_MARGIN_S > Date.now() / 1000) return Promise.resolve(cached.url)

  // Signing needs a session; without one the old link is all there is.
  if (signingUnsupported || !useAuthStore().getToken()) {
    return Promise.resolve(unsignedPreviewUrl(source, width))
  }

  return new Promise((resolve) => {
    queue.push({ src: source, width, resolve })
    if (queue.length >= MAX_PER_BATCH) {
      if (flushTimer) clearTimeout(flushTimer)
      flush()
    } else if (!flushTimer) {
      flushTimer = setTimeout(flush, BATCH_DELAY_MS)
    }
  })
}
