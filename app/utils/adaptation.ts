import type {
  RecipeAdaptation,
  RecipeAdaptationAlternative,
  RecipeAdaptationCost,
  RecipeAdaptationGoal,
  RecipeAdaptationNote,
  RecipeAdaptationSwap,
  RecipeAdaptationTime
} from '~/services/recipeApi'
import type { AdaptedRecipePayload } from '~/services/memberAdaptedRecipesApi'
import { getNutriScoreGrade } from '~/utils/nutriScore'

/** `Nutriscore_A` to `A`; anything else passes through, empty becomes ''. */
export const formatAdaptGrade = (raw?: string | null): string =>
  String(raw || '').replace('Nutriscore_', '')

const firstSwap = (adaptation: RecipeAdaptation): RecipeAdaptationSwap | null => {
  const swap = adaptation.swap
  if (Array.isArray(swap)) return swap[0] ?? null
  return swap ?? null
}

const swapList = (adaptation: RecipeAdaptation): RecipeAdaptationSwap[] => {
  const swap = adaptation.swap
  if (Array.isArray(swap)) return swap.filter(Boolean)
  return swap ? [swap] : []
}

const capitalise = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/**
 * One sentence per swap, for the headline of an adapted answer. The swap's own
 * `reason` is the sentence; without one, the `benefit.swap` pair as "Use <to>
 * instead of <from>", and only then "<line> → <new food>". `benefit.tip` is
 * never used: the backend fills it with raw food-database names.
 */
export const adaptationHeadlines = (
  adaptation: RecipeAdaptation | null | undefined,
  /** The reason in the reader's language, or null to keep the backend's sentence (utils/adaptationReasons). */
  localise: (reason: string) => string | null,
  /** "Use {to} instead of {from}" in the reader's language. */
  useInstead: (from: string, to: string) => string
): string[] => {
  if (!adaptation) return []
  const swaps = swapList(adaptation)
  const pairs = adaptation.benefit?.swap ?? []
  const sentence = (from: string, to: string) => {
    if (!from || from.toLocaleLowerCase() === to.toLocaleLowerCase()) return ''
    return capitalise(useInstead(from, to))
  }
  const lines: string[] = []
  swaps.forEach((swap, index) => {
    const reason = String(swap.reason ?? '').trim()
    if (reason) {
      lines.push(capitalise(localise(reason) ?? reason))
      return
    }
    // The pairs are matched to the swaps by position, so only when there is one each.
    const pair = pairs.length === swaps.length ? pairs[index] : null
    const named = pair ? sentence(String(pair.from || '').trim(), String(pair.to || '').trim()) : ''
    if (named) {
      lines.push(named)
      return
    }
    const from = String(swap.source_line || '').trim()
    const to = String(swap.candidate_label || '').trim()
    if (to) lines.push(from ? `${from} → ${to}` : to)
  })
  if (!lines.length) {
    for (const pair of pairs) {
      const from = String(pair?.from || '').trim()
      const to = String(pair?.to || '').trim()
      if (to) lines.push(sentence(from, to) || to)
    }
  }
  return [...new Set(lines)]
}

/** Only a result that found a change can be saved. */
export const canSaveAdaptation = (adaptation: RecipeAdaptation | null | undefined): boolean =>
  adaptation?.status === 'adapted' && Boolean(adaptation.adapted?.lines?.length)

/** Saved title: the adapted title when the mode renamed the dish, else "<title> (adapted)". */
export const adaptedRecipeTitle = (
  adaptation: RecipeAdaptation,
  baseTitle: string,
  adaptedSuffix: string
): string => {
  const adaptedTitle = String(adaptation.adapted?.title || '').trim()
  const originalTitle = String(adaptation.original?.title || baseTitle || '').trim()
  if (adaptedTitle && adaptedTitle !== originalTitle) return adaptedTitle
  return `${baseTitle} ${adaptedSuffix}`
}

export interface AdaptedRecipeBase {
  title: string
  image_url?: string | null
  nutri_score_label: string | null
}

/**
 * The Nutri-Score letters of an adapted answer: `nutri_score` first, the
 * metric's grades as the older fallback. `after` is empty for an added food
 * and for answers with no numbers.
 */
export const adaptationGrades = (
  adaptation: RecipeAdaptation | null | undefined
): { before: string | null, after: string | null } => {
  const metric = adaptation?.benefit?.metric
  return {
    before: getNutriScoreGrade(adaptation?.nutri_score?.before) ?? getNutriScoreGrade(metric?.grade_before),
    after: getNutriScoreGrade(adaptation?.nutri_score?.after) ?? getNutriScoreGrade(metric?.grade_after)
  }
}

/**
 * The payload `memberAdaptedRecipesApi.saveAdaptedRecipe` stores for one
 * adaptation. FoodChat only overlays a non-empty `nutrition`, so it carries the
 * new grade when the answer has one; `mode` is the goal that was asked for.
 */
export const buildAdaptedRecipePayload = (
  adaptation: RecipeAdaptation,
  context: { region: string, base: AdaptedRecipeBase }
): AdaptedRecipePayload => {
  const swap = firstSwap(adaptation)
  const pair = adaptation.benefit?.swap?.[0]
  const grade = adaptationGrades(adaptation).after
  return {
    mode: adaptation.mode,
    action: swap?.operation,
    original_ingredient: pair?.from || swap?.source_line,
    substitute_ingredient: pair?.to || swap?.candidate_label || null,
    ingredients: (adaptation.adapted?.lines ?? []).map(line => ({ name: line, measurement: '' })),
    nutrition: grade ? { nutri_score_label: grade } : {},
    region: context.region,
    suggestion: { headline: adaptation.benefit?.tip || '', reason: '' },
    base: context.base
  }
}

// The order goals are sent, cached and shown in.
export const ADAPTATION_GOALS: RecipeAdaptationGoal[] = ['nutrition', 'sustainability', 'cost']

export const orderGoals = (goals: RecipeAdaptationGoal[]): RecipeAdaptationGoal[] =>
  ADAPTATION_GOALS.filter(goal => goals.includes(goal))

/** Turns one goal on or off; the last one stays on. */
export const toggleGoal = (goals: RecipeAdaptationGoal[], goal: RecipeAdaptationGoal): RecipeAdaptationGoal[] => {
  if (!goals.includes(goal)) return orderGoals([...goals, goal])
  return goals.length > 1 ? goals.filter(other => other !== goal) : goals
}

/**
 * The goals to open with: nutrition for a recipe scoring C, D or E in the
 * region, else nutrition and footprint (an A or B recipe, or one with no
 * grade, has most to gain on both).
 */
export const defaultAdaptationGoals = (grade: string | null | undefined): RecipeAdaptationGoal[] =>
  grade === 'C' || grade === 'D' || grade === 'E' ? ['nutrition'] : ['nutrition', 'sustainability']

/**
 * One cache key per question asked of the backend. Restrictions are part of
 * it: the same recipe answers differently for a member with an allergy.
 */
export const adaptationCacheKey = (parts: {
  goals: RecipeAdaptationGoal[]
  cost: RecipeAdaptationCost
  time: RecipeAdaptationTime
  region: string
  allergens: string[]
  diet: string | null
}): string =>
  [
    orderGoals(parts.goals).join('+'),
    parts.cost,
    parts.time,
    parts.region,
    [...parts.allergens].sort().join(','),
    parts.diet || ''
  ].join('|')

/** `benefit.notes` entries are plain strings or `{kind, text}`; both come as text. */
export const adaptationNoteText = (note: RecipeAdaptationNote | null | undefined): string => {
  if (typeof note === 'string') return note.trim()
  return String(note?.text || '').trim()
}

export const adaptationNotes = (adaptation: RecipeAdaptation): string[] =>
  (adaptation.benefit?.notes ?? []).map(adaptationNoteText).filter(Boolean)

/** `alternatives` carry the letter under a region-suffixed key. */
const GRADE_KEYS: Record<string, string[]> = {
  IE: ['nutri_score_ie'],
  HU: ['nutri_score_hu'],
  SI: ['nutri_score_slovenian', 'nutri_score_si'],
  EU: ['nutri_score_eu']
}

export const alternativeGrade = (
  alternative: RecipeAdaptationAlternative,
  region: string | null | undefined
): string | null => {
  const keys = GRADE_KEYS[String(region || '').toUpperCase()] ?? []
  for (const key of keys) {
    const grade = getNutriScoreGrade(alternative[key])
    if (grade) return grade
  }
  return null
}

/** The way an answer is shown, decided by `status`, `reason_code` and `alternatives`. */
export type AdaptationView
  = | 'adapted'
    | 'serve_with'
    | 'alternatives'
    | 'already_healthy'
    | 'not_suitable'
    | 'nothing'
    | 'pending'

export const adaptationView = (adaptation: RecipeAdaptation): AdaptationView => {
  switch (adaptation.status) {
    case 'pending':
      return 'pending'
    case 'not_suitable_for_user':
      return 'not_suitable'
    case 'adapted':
      return adaptation.serve_with ? 'serve_with' : 'adapted'
    case 'no_suggestion':
    case 'not_scored':
      if (adaptation.serve_with) return 'serve_with'
      if (adaptation.alternatives?.length) return adaptation.reason_code === 'already_healthy' ? 'already_healthy' : 'alternatives'
      if (adaptation.reason_code === 'already_healthy') return 'already_healthy'
      return 'nothing'
    default:
      return 'nothing'
  }
}
