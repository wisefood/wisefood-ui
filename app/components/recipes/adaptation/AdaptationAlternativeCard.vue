<template>
  <!--
    One similar recipe that does better than the one on screen: a row of a
    plain list. A different recipe, so the title links to it; it is never
    presented as an edit of this one.
  -->
  <div class="py-3">
    <div class="flex items-start justify-between gap-3">
      <NuxtLink
        :to="`/recipe-wrangler/${encodeURIComponent(alternative.recipe_id)}`"
        translate="yes"
        class="min-w-0 text-sm font-semibold leading-snug text-zinc-900 hover:text-brandg-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 dark:text-white dark:hover:text-brandg-300"
      >
        {{ alternative.title }}
      </NuxtLink>
      <span
        v-if="grade"
        :class="['flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-black', gradeColor, grade === 'C' ? 'text-zinc-900' : 'text-white']"
        :title="`Nutri-Score ${grade}`"
      >{{ grade }}</span>
    </div>
    <p
      v-if="meta"
      class="mt-0.5 text-xs tabular-nums text-zinc-500 dark:text-zinc-400"
    >
      {{ meta }}
    </p>
    <p
      v-if="alternative.note"
      class="mt-1 text-sm text-zinc-500 dark:text-zinc-400"
    >
      {{ alternative.note }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptationAlternative } from '~/services/recipeApi'
import { alternativeGrade } from '~/utils/adaptation'
import { getCostLevel } from '~/utils/costCategory'
import { getNutriScoreColorBg } from '~/utils/nutriScore'

const props = defineProps<{
  alternative: RecipeAdaptationAlternative
  /** The region the Nutri-Score letter is read for. */
  region?: string | null
}>()

const { t } = useI18n()

const grade = computed(() => alternativeGrade(props.alternative, props.region))
const gradeColor = computed(() => getNutriScoreColorBg(grade.value || ''))
const cost = computed(() => getCostLevel(props.alternative.cost_category))

const co2e = computed(() => {
  const value = props.alternative.sust_per_serving
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(2) : null
})

const duration = computed(() => {
  const value = props.alternative.duration
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null
})

// "15 min · € Low · 0.44 kg CO₂e per serving"
const meta = computed(() => {
  const parts: string[] = []
  if (duration.value !== null) parts.push(`${duration.value} ${t('recipeWrangler.recipe.minuteShort')}`)
  if (cost.value) parts.push(`${cost.value.symbol} ${t(`recipeWrangler.recipe.cost.levels.${cost.value.key}`)}`)
  if (co2e.value !== null) parts.push(t('recipeWrangler.detail.sustainability.perServing', { value: co2e.value }))
  return parts.join(' · ')
})
</script>
