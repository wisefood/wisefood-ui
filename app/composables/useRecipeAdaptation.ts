import { computed, getCurrentInstance, onBeforeUnmount, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import recipeApi, {
  type RecipeAdaptation,
  type RecipeAdaptationCost,
  type RecipeAdaptationGoal,
  type RecipeAdaptationTime
} from '~/services/recipeApi'
import { useMemberRestrictions, type MemberRestrictions } from '~/composables/useMemberRestrictions'
import { adaptationCacheKey, orderGoals } from '~/utils/adaptation'

export interface AdaptationQuestion extends MemberRestrictions {
  goals: RecipeAdaptationGoal[]
  cost: RecipeAdaptationCost
  time: RecipeAdaptationTime
  region: string
  onPending: () => void
  signal: AbortSignal
}

export interface AdaptationFailure {
  message: string
  /** Whether "Try again" can change the outcome. */
  retryable: boolean
}

/**
 * The asking, caching and cancelling behind every adaptation panel:
 *
 * - answers are cached per goals, budget, time, region and the member's
 *   restrictions, so flipping back to a setting already seen is instant;
 * - changing a control aborts the request it makes stale (the fetch and the
 *   wait between `pending` polls), so a slow answer can never overwrite a
 *   newer one;
 * - nothing is requested until `start()`.
 */
export function useAdaptationAnswers(options: {
  region: MaybeRefOrGetter<string>
  ask: (question: AdaptationQuestion) => Promise<RecipeAdaptation>
  describeError: (err: unknown) => AdaptationFailure
}) {
  const { loadRestrictions } = useMemberRestrictions()

  const goals = ref<RecipeAdaptationGoal[]>(['nutrition'])
  const cost = ref<RecipeAdaptationCost>('any')
  const time = ref<RecipeAdaptationTime>('any')
  // Cheaper as a goal replaces "keep the same cost".
  const costLimit = computed<RecipeAdaptationCost>(() => (goals.value.includes('cost') ? 'any' : cost.value))

  const restrictions = ref<MemberRestrictions | null>(null)
  const cache = shallowRef<Record<string, RecipeAdaptation>>({})
  const loading = ref(false)
  // The backend answered "still working" at least once for the current request.
  const pending = ref(false)
  const failure = ref<AdaptationFailure | null>(null)
  const error = computed(() => failure.value?.message ?? null)
  const retryable = computed(() => failure.value?.retryable ?? true)
  const started = ref(false)

  let controller: AbortController | null = null

  const key = computed(() => {
    if (!restrictions.value) return null
    return adaptationCacheKey({
      goals: goals.value,
      cost: costLimit.value,
      time: time.value,
      region: toValue(options.region),
      allergens: restrictions.value.allergens,
      diet: restrictions.value.diet
    })
  })

  const result = computed<RecipeAdaptation | null>(() => (key.value ? cache.value[key.value] ?? null : null))

  const load = async (force = false) => {
    const current = key.value
    if (!current) return
    controller?.abort()
    controller = null
    failure.value = null
    pending.value = false
    if (!force && cache.value[current]) {
      loading.value = false
      return
    }
    const mine = new AbortController()
    controller = mine
    loading.value = true
    try {
      const answer = await options.ask({
        goals: orderGoals(goals.value),
        region: toValue(options.region),
        allergens: restrictions.value?.allergens ?? [],
        diet: restrictions.value?.diet ?? null,
        cost: costLimit.value,
        time: time.value,
        onPending: () => { if (controller === mine) pending.value = true },
        signal: mine.signal
      })
      if (mine.signal.aborted) return
      cache.value = { ...cache.value, [current]: answer }
    } catch (err: unknown) {
      // Superseded by a newer request, or the page went away: not a failure.
      if (mine.signal.aborted) return
      failure.value = options.describeError(err)
    } finally {
      if (controller === mine) {
        controller = null
        loading.value = false
        pending.value = false
      }
    }
  }

  /** Loads the member's restrictions, then the first answer. Optionally picks the goals first. */
  const start = async (startGoals?: RecipeAdaptationGoal[]) => {
    if (startGoals) goals.value = orderGoals(startGoals)
    started.value = true
    // Hold the panel in its loading state while the profile is fetched.
    loading.value = true
    restrictions.value = await loadRestrictions()
    await load()
  }

  /** Forgets everything: a different recipe, or the page's region changed what a stored answer means. */
  const reset = () => {
    controller?.abort()
    controller = null
    cache.value = {}
    loading.value = false
    pending.value = false
    failure.value = null
    started.value = false
  }

  const retry = () => load(true)

  watch([goals, costLimit, time, () => toValue(options.region)], () => {
    if (started.value) void load()
  })

  if (getCurrentInstance()) onBeforeUnmount(() => controller?.abort())

  return { goals, cost, time, restrictions, result, loading, pending, error, retryable, started, start, reset, retry }
}

/**
 * One catalogue recipe's adaptation, asked the way the member sets the
 * controls. Shared by the recipe page's panel and FoodChat's adapt modal; the
 * caller calls `start()` once the recipe it belongs to has loaded.
 */
export function useRecipeAdaptation(options: {
  recipeId: MaybeRefOrGetter<string>
  region: MaybeRefOrGetter<string>
}) {
  const { t } = useI18n()

  return useAdaptationAnswers({
    region: options.region,
    ask: question => recipeApi.getAdaptation(toValue(options.recipeId), question),
    // The gateway nests the reason as `{error: {detail}}`; FastAPI itself uses a
    // bare `{detail}`.
    describeError: (err) => {
      const e = err as { data?: { detail?: string, error?: { detail?: string } }, message?: string }
      return {
        message: String(e?.data?.error?.detail || e?.data?.detail || e?.message || t('recipeWrangler.detail.adaptation.error')),
        retryable: true
      }
    }
  })
}
