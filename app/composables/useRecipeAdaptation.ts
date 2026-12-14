import { computed, getCurrentInstance, onBeforeUnmount, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import recipeApi, {
  type RecipeAdaptation,
  type RecipeAdaptationCost,
  type RecipeAdaptationMode,
  type RecipeAdaptationTime
} from '~/services/recipeApi'
import { useMemberRestrictions, type MemberRestrictions } from '~/composables/useMemberRestrictions'
import { adaptationCacheKey } from '~/utils/adaptation'

/**
 * One recipe's adaptation, asked the way the member sets the controls.
 *
 * Shared by the recipe page's inline panel and FoodChat's adapt modal, so both
 * ask the same question and cache the same way:
 *
 * - answers are cached per goal, budget, time, region and the member's
 *   restrictions, so flipping back to a setting already seen is instant;
 * - changing a control aborts the request it makes stale (the fetch and the
 *   wait between `pending` polls), so a slow answer can never overwrite a
 *   newer one;
 * - nothing is requested until `start()`, which the caller calls once the
 *   recipe it belongs to has loaded.
 */
export function useRecipeAdaptation(options: {
  recipeId: MaybeRefOrGetter<string>
  region: MaybeRefOrGetter<string>
  initialGoal?: RecipeAdaptationMode
}) {
  const { t } = useI18n()
  const { loadRestrictions } = useMemberRestrictions()

  const goal = ref<RecipeAdaptationMode>(options.initialGoal ?? 'nutrition')
  const cost = ref<RecipeAdaptationCost>('any')
  const time = ref<RecipeAdaptationTime>('any')

  const restrictions = ref<MemberRestrictions | null>(null)
  const cache = shallowRef<Record<string, RecipeAdaptation>>({})
  const loading = ref(false)
  // The backend answered "still working" at least once for the current request.
  const pending = ref(false)
  const error = ref<string | null>(null)
  const started = ref(false)

  let controller: AbortController | null = null

  const key = computed(() => {
    if (!restrictions.value) return null
    return adaptationCacheKey({
      goal: goal.value,
      cost: cost.value,
      time: time.value,
      region: toValue(options.region),
      allergens: restrictions.value.allergens,
      diet: restrictions.value.diet
    })
  })

  const result = computed<RecipeAdaptation | null>(() => (key.value ? cache.value[key.value] ?? null : null))

  // The gateway nests the reason as `{error: {detail}}`; FastAPI itself uses a
  // bare `{detail}`. Reading only the latter turned every upstream failure
  // into "API request failed with status NNN" with the cause discarded.
  const describeError = (err: unknown): string => {
    const e = err as { data?: { detail?: string, error?: { detail?: string } }, message?: string }
    return String(e?.data?.error?.detail || e?.data?.detail || e?.message || t('recipeWrangler.detail.adaptation.error'))
  }

  const load = async (force = false) => {
    const current = key.value
    if (!current) return
    controller?.abort()
    controller = null
    error.value = null
    pending.value = false
    if (!force && cache.value[current]) {
      loading.value = false
      return
    }
    const mine = new AbortController()
    controller = mine
    loading.value = true
    try {
      const answer = await recipeApi.getAdaptation(toValue(options.recipeId), {
        mode: goal.value,
        region: toValue(options.region),
        allergens: restrictions.value?.allergens ?? [],
        diet: restrictions.value?.diet ?? null,
        cost: cost.value,
        time: time.value,
        onPending: () => { if (controller === mine) pending.value = true },
        signal: mine.signal
      })
      if (mine.signal.aborted) return
      cache.value = { ...cache.value, [current]: answer }
    } catch (err: unknown) {
      // Superseded by a newer request, or the page went away: not a failure.
      if (mine.signal.aborted) return
      error.value = describeError(err)
    } finally {
      if (controller === mine) {
        controller = null
        loading.value = false
        pending.value = false
      }
    }
  }

  /** Loads the member's restrictions, then the first answer. Optionally picks the goal first. */
  const start = async (startGoal?: RecipeAdaptationMode) => {
    if (startGoal) goal.value = startGoal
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
    error.value = null
    started.value = false
  }

  const retry = () => load(true)

  watch([goal, cost, time, () => toValue(options.region)], () => {
    if (started.value) void load()
  })

  if (getCurrentInstance()) onBeforeUnmount(() => controller?.abort())

  return { goal, cost, time, restrictions, result, loading, pending, error, started, start, reset, retry }
}
