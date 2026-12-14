<template>
  <!--
    Similar recipes as a plain list: three first, the rest behind a button, so
    nothing scrolls sideways on a phone.
  -->
  <div>
    <ul class="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-700 dark:border-zinc-700">
      <li
        v-for="alternative in shown"
        :key="alternative.recipe_id"
      >
        <RecipesAdaptationAlternativeCard
          :alternative="alternative"
          :region="region"
        />
      </li>
    </ul>
    <button
      v-if="hidden > 0"
      type="button"
      class="mt-2 text-sm font-medium text-brandg-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 dark:text-brandg-300"
      @click="expanded = true"
    >
      {{ t('recipeWrangler.detail.adaptation.showMore', { n: hidden }) }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptationAlternative } from '~/services/recipeApi'

const FIRST = 3

const props = defineProps<{
  alternatives: RecipeAdaptationAlternative[]
  region?: string | null
}>()

const { t } = useI18n()
const expanded = ref(false)
const shown = computed(() => expanded.value ? props.alternatives : props.alternatives.slice(0, FIRST))
const hidden = computed(() => props.alternatives.length - shown.value.length)
</script>
