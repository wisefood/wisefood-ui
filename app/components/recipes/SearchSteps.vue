<!--
  What a streamed recipe search is doing. While it runs, a list that pushes up:
  the newest step at the bottom, older ones rising and quietening. Once it has
  answered, one line saying what the question was read as.

  The component stays mounted so that its single polite live region can
  announce the outcome as well as the start.
-->
<template>
  <div class="scroll-mb-24">
    <p
      class="sr-only"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ announcement }}
    </p>

    <TransitionGroup
      v-if="running"
      tag="ol"
      name="search-step"
      class="search-steps relative mx-auto flex h-72 max-w-xl flex-col justify-end gap-4 overflow-hidden py-6"
    >
      <li
        v-for="(line, index) in visibleLines"
        :key="line.id"
        class="flex w-full items-start gap-3"
        :class="ageClass(visibleLines.length - 1 - index)"
      >
        <UIcon
          :name="line.running ? 'i-lucide-loader-circle' : 'i-lucide-check'"
          class="mt-0.5 size-5 shrink-0 text-brandg-600 dark:text-brandg-400"
          :class="line.running ? 'animate-spin motion-reduce:animate-none' : ''"
          aria-hidden="true"
        />
        <div class="min-w-0">
          <p class="text-base font-medium">
            {{ line.text }}
          </p>
          <ul
            v-if="line.chips.length"
            class="mt-2 flex flex-wrap gap-1.5"
          >
            <li
              v-for="chip in line.chips"
              :key="chip"
              class="rounded-full bg-brandg-100 px-3 py-1 text-sm text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100"
            >
              {{ chip }}
            </li>
          </ul>
        </div>
      </li>
    </TransitionGroup>

    <div
      v-else-if="summaryChips.length"
      class="mb-6 flex flex-wrap items-center gap-1.5"
    >
      <span class="mr-1 text-sm text-zinc-600 dark:text-zinc-400">{{ t('recipeWrangler.searchSteps.lookingFor') }}</span>
      <span
        v-for="chip in summaryChips"
        :key="chip"
        class="rounded-full bg-brandg-100 px-3 py-1 text-sm text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100"
      >{{ chip }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFacetLabels } from '~/composables/useFacetLabels'
import type { RecipeSearchStep } from '~/services/recipeApi'
import { formatDishTypeLabel } from '~/utils/dishTypes'
import { humanizeFacet } from '~/utils/facetPresentation'

const props = defineProps<{
  steps: RecipeSearchStep[]
  running: boolean
}>()

const { t, te, locale } = useI18n()
const { label: facetLabel } = useFacetLabels()

const KEY = 'recipeWrangler.searchSteps'
const VISIBLE = 4

const dietLabel = (tag: string) => {
  const key = `recipeWrangler.filters.dietTagsOptions.${tag.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())}`
  return te(key) ? t(key) : humanizeFacet(tag)
}

const understoodChips = (step: RecipeSearchStep | undefined): string[] => {
  const read = step?.understood
  if (!read) return []
  const chips = [
    ...(read.diet ?? []).map(dietLabel),
    ...(read.dish_types ?? []).map(formatDishTypeLabel),
    ...(read.cuisines ?? []).map(facetLabel),
    ...(read.moods ?? []).map(facetLabel),
    ...(read.ingredients ?? []),
    ...(read.excluded ?? []).map(name => t(`${KEY}.without`, { name }))
  ]
  if (read.max_minutes) chips.push(t(`${KEY}.maxMinutes`, { minutes: read.max_minutes }))
  if (read.min_servings) chips.push(t(`${KEY}.servings`, { count: read.min_servings }, read.min_servings))
  if (read.title) chips.unshift(read.title)
  return [...new Set(chips)]
}

const needsText = (needs: RecipeSearchStep['needs']) => [
  needs?.allergens ? t(`${KEY}.avoidingAllergens`, { count: needs.allergens }, needs.allergens) : '',
  ...(needs?.diets ?? []).map(dietLabel),
  needs?.excluded_ingredients
    ? t(`${KEY}.avoidingIngredients`, { count: needs.excluded_ingredients }, needs.excluded_ingredients)
    : ''
].filter(Boolean).join(' · ')

const stepText = (step: RecipeSearchStep): string => {
  const phase = step.status === 'running' ? 'running' : 'done'
  if (step.id === 'found') {
    return step.count
      ? t(`${KEY}.found.done`, { count: step.count.toLocaleString(locale.value) }, step.count)
      : t(`${KEY}.found.none`)
  }

  const params: Record<string, string> = {}
  let plural = 2
  let suffix: string = phase
  if (step.id === 'search' && phase === 'running') {
    if (step.catalog) {
      params.catalog = new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }).format(step.catalog)
    } else {
      suffix = 'runningAny'
    }
  } else if (step.count !== undefined) {
    params.count = step.count.toLocaleString(locale.value)
    plural = step.count
  }
  if (step.id === 'understand' && phase === 'done' && !understoodChips(step).length) suffix = 'doneAsWritten'
  if (step.id === 'needs') params.needs = needsText(step.needs)

  // The server names the line; the step's own id covers a name we do not have.
  const own = `${KEY}.${step.id}.${suffix}`
  const sent = step.label_key
  const key = [sent && `${sent}.${suffix}`, sent, own].find(candidate => candidate && te(candidate))
  return key ? t(key, params, plural) : ''
}

const lines = computed(() => props.steps
  .map(step => ({
    id: step.id,
    running: step.status === 'running',
    text: stepText(step),
    chips: step.status === 'done' ? understoodChips(step) : []
  }))
  .filter(line => line.text))

const visibleLines = computed(() => lines.value.slice(-VISIBLE))

const summaryChips = computed(() => understoodChips(props.steps.find(step => step.id === 'understand')))

// Two or three announcements a search, not one per frame.
const announcement = computed(() => {
  const found = lines.value.find(line => line.id === 'found')
  if (found) return found.text
  if (!props.running) return ''
  const line = [...lines.value].reverse().find(entry => entry.id === 'understand' || entry.id === 'broaden')
  return line ? [line.text, line.chips.join(', ')].filter(Boolean).join(' ') : ''
})

// Older steps are quieter in colour, keeping their contrast readable.
const ageClass = (age: number) => age === 0
  ? 'text-zinc-900 dark:text-white'
  : age === 1 ? 'text-zinc-600 dark:text-zinc-300' : 'text-zinc-500 dark:text-zinc-400'
</script>

<style scoped>
/* A fixed window: the newest step stays put and older ones rise out of it. */
.search-steps {
  mask-image: linear-gradient(to bottom, transparent, black 3rem);
}

.search-step-move,
.search-step-enter-active,
.search-step-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.search-step-enter-from {
  opacity: 0;
  transform: translateY(1rem);
}

.search-step-leave-to {
  opacity: 0;
  transform: translateY(-1rem);
}

.search-step-leave-active {
  position: absolute;
}

@media (prefers-reduced-motion: reduce) {
  .search-step-move,
  .search-step-enter-active,
  .search-step-leave-active {
    transition: none;
  }
}
</style>
