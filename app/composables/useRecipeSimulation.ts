import { computed, getCurrentInstance, onBeforeUnmount, reactive, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import recipeApi, {
  readRecipeError,
  type RecipeSimulatedRecipe,
  type RecipeSimulationEdit,
  type RecipeSimulationRequest,
  type RecipeSimulationResult,
  type RecipeSimulationStart
} from '~/services/recipeApi'
import { useMemberRestrictions, type MemberRestrictions } from '~/composables/useMemberRestrictions'

/** An edit plus what the line needs to say about it. */
export interface SimulationLineEdit extends RecipeSimulationEdit {
  /** The new food's name, for a swap. */
  name?: string
}

export interface SimulationFailure {
  message: string
  retryable: boolean
}

const RECALCULATE_DELAY = 350
const KNOWN_ERRORS = ['bad_position', 'bad_candidate', 'bad_weight', 'bad_edit', 'no_active_profile']

/**
 * "Try your own swaps" for one recipe: its lines, the member's edits (one per
 * line) and what they do to the figures. Nothing is saved; edits last as long
 * as the page shows this recipe in this region.
 */
export function useRecipeSimulation(options: {
  recipeId: MaybeRefOrGetter<string>
  region: MaybeRefOrGetter<string>
}) {
  const { t } = useI18n()
  const { loadRestrictions } = useMemberRestrictions()

  const restrictions = ref<MemberRestrictions>({ allergens: [], diet: null })
  const data = shallowRef<RecipeSimulationStart | null>(null)
  const loading = ref(false)
  const loadError = ref<SimulationFailure | null>(null)

  const edits = shallowRef<Record<number, SimulationLineEdit>>({})
  const result = shallowRef<RecipeSimulationResult | null>(null)
  const calculating = ref(false)
  const calculationError = ref<SimulationFailure | null>(null)

  const showRecipe = ref(false)
  const recipe = shallowRef<RecipeSimulatedRecipe | null>(null)
  const recipeLoading = ref(false)
  const recipeError = ref<SimulationFailure | null>(null)

  let loadController: AbortController | null = null
  let calculation: AbortController | null = null
  let writing: AbortController | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  const editList = computed(() => Object.values(edits.value))
  const hasEdits = computed(() => editList.value.length > 0)

  const describe = (err: unknown): SimulationFailure => {
    const { reason, retryable } = readRecipeError(err)
    const key = KNOWN_ERRORS.includes(reason) ? reason : retryable ? 'offline' : 'generic'
    return { message: t(`recipeWrangler.detail.simulate.errors.${key}`), retryable }
  }

  const request = (): RecipeSimulationRequest => ({
    region: toValue(options.region),
    edits: editList.value.map(({ position, op, candidate_id, weight_g }) => ({ position, op, candidate_id, weight_g })),
    allergens: restrictions.value.allergens,
    diet: restrictions.value.diet
  })

  const load = async () => {
    loadController?.abort()
    const mine = new AbortController()
    loadController = mine
    loading.value = true
    loadError.value = null
    try {
      restrictions.value = await loadRestrictions()
      if (mine.signal.aborted) return
      const answer = await recipeApi.getSimulation(toValue(options.recipeId), toValue(options.region), mine.signal)
      if (mine.signal.aborted) return
      data.value = answer
    } catch (err) {
      if (!mine.signal.aborted) loadError.value = describe(err)
    } finally {
      if (loadController === mine) {
        loadController = null
        loading.value = false
      }
    }
  }

  const start = () => {
    if (data.value || loading.value) return
    return load()
  }

  const calculate = async () => {
    calculation?.abort()
    if (!hasEdits.value) {
      calculation = null
      calculating.value = false
      return
    }
    const mine = new AbortController()
    calculation = mine
    calculating.value = true
    try {
      const answer = await recipeApi.simulate(toValue(options.recipeId), request(), mine.signal)
      if (!mine.signal.aborted) result.value = answer
    } catch (err) {
      if (mine.signal.aborted) return
      result.value = null
      calculationError.value = describe(err)
    } finally {
      if (calculation === mine) {
        calculation = null
        calculating.value = false
      }
    }
  }

  const writeRecipe = async () => {
    writing?.abort()
    const mine = new AbortController()
    writing = mine
    recipeLoading.value = true
    recipeError.value = null
    try {
      const answer = await recipeApi.getSimulatedRecipe(toValue(options.recipeId), request(), mine.signal)
      if (!mine.signal.aborted) recipe.value = answer
    } catch (err) {
      if (mine.signal.aborted) return
      recipe.value = null
      recipeError.value = describe(err)
    } finally {
      if (writing === mine) {
        writing = null
        recipeLoading.value = false
      }
    }
  }

  const stopPending = () => {
    if (timer) clearTimeout(timer)
    timer = null
    calculation?.abort()
    calculation = null
    writing?.abort()
    writing = null
  }

  // Every change of the edits: the old answers are stale at once, the new ones
  // are asked for when the member pauses.
  watch(edits, () => {
    stopPending()
    calculationError.value = null
    recipe.value = null
    recipeError.value = null
    calculating.value = hasEdits.value
    recipeLoading.value = showRecipe.value
    if (!hasEdits.value) result.value = null
    if (!data.value) return
    timer = setTimeout(() => {
      timer = null
      void calculate()
      if (showRecipe.value) void writeRecipe()
    }, RECALCULATE_DELAY)
  })

  const toggleRecipe = () => {
    showRecipe.value = !showRecipe.value
    if (showRecipe.value && !recipe.value && !timer) void writeRecipe()
  }

  const setEdit = (edit: SimulationLineEdit) => {
    edits.value = { ...edits.value, [edit.position]: edit }
  }

  const undo = (position: number) => {
    if (!(position in edits.value)) return
    edits.value = Object.fromEntries(Object.entries(edits.value).filter(([key]) => Number(key) !== position))
  }

  const reset = () => {
    if (hasEdits.value) edits.value = {}
  }

  const retry = () => {
    calculationError.value = null
    void calculate()
  }

  /** Forgets everything: another recipe or region. */
  const clear = () => {
    loadController?.abort()
    loadController = null
    stopPending()
    data.value = null
    loading.value = false
    loadError.value = null
    edits.value = {}
    result.value = null
    calculating.value = false
    calculationError.value = null
    showRecipe.value = false
    recipe.value = null
    recipeLoading.value = false
    recipeError.value = null
  }

  const searchFoods = (position: number, q: string, signal: AbortSignal) => recipeApi.getSimulationFoods(
    toValue(options.recipeId),
    { region: toValue(options.region), position, q, ...restrictions.value },
    signal
  )

  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      loadController?.abort()
      stopPending()
    })
  }

  return reactive({
    data, loading, loadError, edits, hasEdits, result, calculating, calculationError,
    showRecipe, recipe, recipeLoading, recipeError,
    start, load, setEdit, undo, reset, retry, clear, toggleRecipe, writeRecipe, searchFoods, describe
  })
}

export type RecipeSimulation = ReturnType<typeof useRecipeSimulation>
