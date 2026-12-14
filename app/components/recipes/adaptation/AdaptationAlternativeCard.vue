<template>
  <!--
    One similar recipe that does better than the one on screen. A different
    recipe, so it links to it; it is never presented as an edit of this one.
  -->
  <NuxtLink
    :to="`/recipe-wrangler/${encodeURIComponent(alternative.recipe_id)}`"
    class="group flex h-full flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 transition-all dark:border-zinc-700 dark:bg-zinc-800 pointer-fine:hover:-translate-y-0.5 pointer-fine:hover:border-brandg-300 pointer-fine:hover:shadow-md dark:pointer-fine:hover:border-brandg-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500"
  >
    <div class="flex items-start justify-between gap-3">
      <h4
        translate="yes"
        class="line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-zinc-900 dark:text-white"
      >
        {{ alternative.title }}
      </h4>
      <span
        v-if="grade"
        :class="['flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm font-black', gradeColor, grade === 'C' ? 'text-zinc-900' : 'text-white']"
        :title="`Nutri-Score ${grade}`"
      >{{ grade }}</span>
    </div>

    <ul class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
      <li
        v-if="co2e !== null"
        class="inline-flex items-center gap-1"
      >
        <UIcon
          name="i-lucide-leaf"
          class="h-3.5 w-3.5 text-brandg-600 dark:text-brandg-400"
        />
        {{ t('recipeWrangler.detail.sustainability.perServing', { value: co2e }) }}
      </li>
      <li
        v-if="duration !== null"
        class="inline-flex items-center gap-1"
      >
        <UIcon
          name="i-lucide-clock"
          class="h-3.5 w-3.5 text-zinc-400"
        />
        {{ duration }} {{ t('recipeWrangler.recipe.minuteShort') }}
      </li>
      <li
        v-if="cost"
        class="inline-flex items-center gap-1"
      >
        <span
          :class="['font-black tracking-tight', cost.textClass]"
          aria-hidden="true"
        >{{ cost.symbol }}</span>
        <span :class="cost.textClass">{{ t(`recipeWrangler.recipe.cost.levels.${cost.key}`) }}</span>
      </li>
    </ul>

    <p
      v-if="alternative.note"
      class="mt-auto text-xs leading-relaxed text-zinc-600 dark:text-zinc-300"
    >
      {{ alternative.note }}
    </p>
  </NuxtLink>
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
</script>
