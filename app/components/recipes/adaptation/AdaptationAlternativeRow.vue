<template>
  <!--
    Similar recipes in a horizontal scroll-snap row. Cards keep one width so a
    third of the next one peeks in on a phone and says "there is more".
  -->
  <ul
    class="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
    tabindex="-1"
  >
    <li
      v-for="alternative in alternatives"
      :key="alternative.recipe_id"
      class="w-[16.5rem] shrink-0 snap-start sm:w-72"
    >
      <RecipesAdaptationAlternativeCard
        :alternative="alternative"
        :region="region"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { RecipeAdaptationAlternative } from '~/services/recipeApi'

defineProps<{
  alternatives: RecipeAdaptationAlternative[]
  region?: string | null
}>()
</script>
