<template>
  <!--
    "Improve this recipe" for a recipe pasted into the analyser: the recipe
    page's Improve dialog, without Save (there is no recipe to save it to).
  -->
  <div>
    <button
      type="button"
      class="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500"
      @click="openDialog"
    >
      {{ t('recipeWrangler.detail.adaptation.cta') }}
    </button>

    <UModal
      v-model:open="open"
      :title="t('recipeWrangler.detail.adaptation.panelTitle')"
      :description="t('recipeWrangler.detail.adaptation.panelSubtitle')"
      :ui="{ content: 'max-w-2xl' }"
    >
      <template #content>
        <div class="p-6 sm:p-7 bg-white dark:bg-zinc-900 max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <div class="mb-5">
            <h3 class="text-2xl font-claude text-zinc-900 dark:text-white">
              {{ t('recipeWrangler.detail.adaptation.panelTitle') }}
            </h3>
            <p class="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {{ t('recipeWrangler.detail.adaptation.panelSubtitle') }}
            </p>
          </div>

          <RecipesAdaptationControls
            v-model:goals="goals"
            v-model:cost="cost"
            v-model:time="time"
            :restrictions="restrictions ?? undefined"
            class="mb-5"
          />

          <div class="space-y-3">
            <RecipesAdaptationResult
              :adaptation="result"
              :loading="loading || !started"
              :loading-text="t('recipeWrangler.detail.adaptation.analysisLoading')"
              :pending="pending"
              :error="error"
              :retryable="retryable"
              :region="region"
              @retry="retry"
            />
            <p class="text-xs text-zinc-500 dark:text-zinc-400">
              {{ t('recipeWrangler.detail.adaptation.note') }}
            </p>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAnalysedRecipeAdaptation } from '~/composables/useAnalysedRecipeAdaptation'

const props = defineProps<{
  /** The `/profile` response exactly as received. */
  analysis: unknown
  /** The region it was analysed for. */
  region: string
}>()

const { t } = useI18n()
const open = ref(false)

const {
  goals, cost, time, restrictions, result, loading, pending, error, retryable, started, start, reset, retry
} = useAnalysedRecipeAdaptation({ analysis: () => props.analysis, region: () => props.region })

const openDialog = () => {
  open.value = true
  if (!started.value) void start()
}

// A new analysis: nothing answered about the old one still holds.
watch(() => props.analysis, () => {
  open.value = false
  reset()
})
</script>
