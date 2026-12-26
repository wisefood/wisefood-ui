import { getCurrentScope, onScopeDispose, ref } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import recipeApi from '~/services/recipeApi'
import type { RecipeParamSearchResult, RecipeSearchParams, RecipeSearchStep } from '~/services/recipeApi'
import { useAccessibilityStore } from '~/stores/accessibility'

/** At most one step change per this, so the list can be read as it moves. */
const STEP_PACE_MS = 350
/** The animation never holds the results back longer than this. */
const MAX_RESULT_HOLD_MS = 600

export interface RecipeSearchStreamError {
  message: string
  status?: number
  code: string
  retryable: boolean
}

/**
 * The streamed recipe search: `steps` fills in as the server works and
 * `search()` resolves with the same payload as the plain search. A new search
 * or leaving the page ends the one in flight, which then resolves to null.
 */
export function useRecipeSearchStream() {
  const steps = ref<RecipeSearchStep[]>([])
  /** True while a stream (not the plain fallback) is being read. */
  const streaming = ref(false)

  const preferredMotion = usePreferredReducedMotion()
  const accessibility = useAccessibilityStore()

  let active: AbortController | null = null
  let queue: RecipeSearchStep[] = []
  let timer: ReturnType<typeof setTimeout> | null = null
  let shownAt = 0
  let pace = STEP_PACE_MS

  function apply(step: RecipeSearchStep) {
    const index = steps.value.findIndex(existing => existing.id === step.id)
    if (index >= 0) steps.value.splice(index, 1, step)
    else steps.value.push(step)
    shownAt = Date.now()
  }

  function drain() {
    if (timer) return
    while (queue.length) {
      const wait = shownAt + pace - Date.now()
      if (wait > 0) {
        timer = setTimeout(() => {
          timer = null
          drain()
        }, wait)
        return
      }
      apply(queue.shift()!)
    }
  }

  function enqueue(step: RecipeSearchStep) {
    // A step that finished before it was ever shown appears already done.
    const waiting = queue.findIndex(queued => queued.id === step.id)
    if (waiting >= 0) queue.splice(waiting, 1, step)
    else queue.push(step)
    drain()
  }

  function flush() {
    if (timer) clearTimeout(timer)
    timer = null
    queue.forEach(apply)
    queue = []
  }

  function cancel() {
    active?.abort()
    active = null
    if (timer) clearTimeout(timer)
    timer = null
    queue = []
    streaming.value = false
  }

  function reset() {
    cancel()
    steps.value = []
  }

  if (getCurrentScope()) onScopeDispose(cancel)

  async function search(params: RecipeSearchParams): Promise<(RecipeParamSearchResult & { streamed: boolean }) | null> {
    reset()
    const controller = new AbortController()
    active = controller
    streaming.value = true
    shownAt = 0
    pace = preferredMotion.value === 'reduce' || accessibility.reducedMotion ? 0 : STEP_PACE_MS
    let streamed = true

    try {
      for await (const event of recipeApi.searchRecipesStream(params, { signal: controller.signal })) {
        if (controller.signal.aborted) return null
        if (event.type === 'fallback') {
          streamed = false
          streaming.value = false
          steps.value = []
        } else if (event.type === 'step') {
          // A cached answer is instant; pacing it would only slow it down.
          if (event.step.cached) pace = 0
          if (event.step.status !== 'skipped') enqueue(event.step)
        } else if (event.type === 'error') {
          throw {
            message: 'Failed to search recipes',
            status: event.status,
            code: event.code,
            retryable: event.retryable
          } satisfies RecipeSearchStreamError
        } else {
          if (streamed) {
            enqueue({ id: 'found', status: 'done', count: event.result.total })
            const hold = pace ? Math.min(MAX_RESULT_HOLD_MS, (queue.length + 1) * pace) : 0
            if (hold) await new Promise(resolve => setTimeout(resolve, hold))
            if (controller.signal.aborted) return null
            flush()
          }
          // Returning closes the stream; only `done` was left to come.
          return { ...event.result, streamed }
        }
      }
      return null
    } catch (error) {
      if (controller.signal.aborted) return null
      flush()
      steps.value = []
      throw error
    } finally {
      if (active === controller) {
        active = null
        streaming.value = false
      }
    }
  }

  return { steps, streaming, search, cancel, reset }
}
