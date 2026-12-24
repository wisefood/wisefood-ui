import { toValue, type MaybeRefOrGetter } from 'vue'
import { useI18n } from 'vue-i18n'
import recipeApi, { readRecipeError } from '~/services/recipeApi'
import { useAdaptationAnswers } from '~/composables/useRecipeAdaptation'

/**
 * Adaptations of a recipe the member pasted into the analyser. There is no
 * recipe id: the `/profile` response goes back to the backend as it came.
 */
export function useAnalysedRecipeAdaptation(options: {
  analysis: MaybeRefOrGetter<unknown>
  /** The region the analysis was run for. */
  region: MaybeRefOrGetter<string>
}) {
  const { t } = useI18n()
  const ta = (key: string) => t(`recipeWrangler.detail.adaptation.${key}`)

  return useAdaptationAnswers({
    region: options.region,
    ask: ({ goals, region, allergens, diet, cost, time, signal }) => recipeApi.adaptAnalysis(
      { goals, region, allergens, diet, cost, time, analysis: toValue(options.analysis) },
      signal
    ),
    describeError: (err) => {
      const { reason, retryable } = readRecipeError(err)
      if (reason === 'profile_outdated') return { message: ta('analysisOutdated'), retryable: false }
      if (retryable) return { message: ta('error'), retryable: true }
      return { message: ta('analysisUnavailable'), retryable: false }
    }
  })
}
