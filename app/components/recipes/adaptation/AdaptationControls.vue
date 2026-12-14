<template>
  <!--
    The three questions an adaptation is asked: what to improve, what budget to
    keep to, and how much time it may take. The goal is a radiogroup (arrow keys
    move and select); budget and time are selects. Used by the recipe page's
    inline panel and by FoodChat's adapt modal, so both ask the same way.
  -->
  <div class="space-y-3">
    <div
      role="radiogroup"
      :aria-label="t('recipeWrangler.detail.adaptation.goalLabel')"
      :data-flows="flowsAnchor"
      class="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900/60"
      @keydown="onGoalKeydown"
    >
      <button
        v-for="option in goals"
        :key="option.value"
        :ref="(el: unknown) => setGoalRef(option.value, el)"
        type="button"
        role="radio"
        :aria-checked="goal === option.value"
        :tabindex="goal === option.value ? 0 : -1"
        :class="[
          'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-2 text-[0.8125rem] font-semibold leading-tight transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brandg-500',
          goal === option.value
            ? 'bg-white text-brandg-700 shadow-sm ring-1 ring-brandg-200 dark:bg-zinc-700 dark:text-brandg-300 dark:ring-brandg-700'
            : 'text-zinc-600 hover:bg-white/60 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white'
        ]"
        @click="goal = option.value"
      >
        <UIcon
          :name="option.icon"
          class="h-4 w-4 shrink-0"
        />
        <span class="text-center">{{ option.label }}</span>
      </button>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <label class="block min-w-0">
        <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {{ t('recipeWrangler.detail.adaptation.budgetLabel') }}
        </span>
        <USelect
          v-model="cost"
          :items="costItems"
          :aria-label="t('recipeWrangler.detail.adaptation.budgetLabel')"
          class="w-full"
          size="lg"
        />
      </label>
      <label class="block min-w-0">
        <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {{ t('recipeWrangler.detail.adaptation.timeLabel') }}
        </span>
        <USelect
          v-model="time"
          :items="timeItems"
          :aria-label="t('recipeWrangler.detail.adaptation.timeLabel')"
          class="w-full"
          size="lg"
        />
      </label>
    </div>

    <!-- For you: what the suggestions are checked against -->
    <div
      v-if="restrictions !== undefined"
      class="flex flex-wrap items-center gap-1.5 text-xs"
    >
      <span class="inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        <UIcon
          name="i-lucide-shield-check"
          class="h-3.5 w-3.5 text-brandg-600 dark:text-brandg-400"
        />
        {{ t('recipeWrangler.detail.adaptation.forYou') }}
      </span>
      <template v-if="restrictionChips.length">
        <span
          v-for="chip in restrictionChips"
          :key="chip.key"
          class="inline-flex items-center rounded-full border border-brandg-200 bg-brandg-50 px-2.5 py-1 font-medium text-brandg-800 dark:border-brandg-700 dark:bg-brandg-900/30 dark:text-brandg-200"
        >
          {{ chip.label }}
        </span>
      </template>
      <span
        v-else
        class="text-zinc-600 dark:text-zinc-300"
      >
        {{ t('recipeWrangler.detail.adaptation.forYouHint') }}
        <NuxtLink
          to="/my-profile"
          class="font-semibold text-brandg-700 underline underline-offset-2 hover:text-brandg-900 dark:text-brandg-300 dark:hover:text-brandg-100"
        >
          {{ t('recipeWrangler.detail.adaptation.forYouLink') }}
        </NuxtLink>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptationCost, RecipeAdaptationMode, RecipeAdaptationTime } from '~/services/recipeApi'
import type { MemberRestrictions } from '~/composables/useMemberRestrictions'
import { allergenLabel } from '~/utils/allergens'

const goal = defineModel<RecipeAdaptationMode>('goal', { required: true })
const cost = defineModel<RecipeAdaptationCost>('cost', { required: true })
const time = defineModel<RecipeAdaptationTime>('time', { required: true })

const props = withDefaults(defineProps<{
  /**
   * The member's allergies and diet, for the "For you" line. Leave it out to
   * hide the line; pass null (not loaded yet) or an empty set for the hint.
   */
  restrictions?: MemberRestrictions | null
  /** The `data-flows` anchor the Flows tours target on the goal group. */
  flowsAnchor?: string
}>(), { restrictions: undefined, flowsAnchor: 'recipes-adapt-modes' })

const { t, te } = useI18n()

const goals = computed(() => ([
  { value: 'nutrition' as RecipeAdaptationMode, label: t('recipeWrangler.detail.adaptation.goalNutrition'), icon: 'i-lucide-heart-pulse' },
  { value: 'sustainability' as RecipeAdaptationMode, label: t('recipeWrangler.detail.adaptation.goalSustainability'), icon: 'i-lucide-leaf' },
  { value: 'combined' as RecipeAdaptationMode, label: t('recipeWrangler.detail.adaptation.goalCombined'), icon: 'i-lucide-sparkles' }
]))

const costItems = computed(() => (['any', 'same', 'cheaper'] as RecipeAdaptationCost[]).map(value => ({
  value,
  label: t(`recipeWrangler.detail.adaptation.budget.${value}`)
})))

const timeItems = computed(() => (['any', 'same', 'faster'] as RecipeAdaptationTime[]).map(value => ({
  value,
  label: t(`recipeWrangler.detail.adaptation.time.${value}`)
})))

const restrictionChips = computed(() => {
  const chips: Array<{ key: string, label: string }> = []
  for (const allergen of props.restrictions?.allergens ?? []) {
    chips.push({ key: `a-${allergen}`, label: allergenLabel(allergen, t, te) })
  }
  const diet = props.restrictions?.diet
  if (diet) {
    const key = `recipeWrangler.detail.adaptation.diets.${diet}`
    chips.push({ key: `d-${diet}`, label: te(key) ? t(key) : diet })
  }
  return chips
})

// Radiogroup keyboard: arrows move the choice (and the focus with it), as a
// native radio group does; Home and End jump to the ends.
const goalRefs = new Map<RecipeAdaptationMode, HTMLElement>()
const setGoalRef = (value: RecipeAdaptationMode, el: unknown) => {
  const node = (el as { $el?: HTMLElement } | null)?.$el ?? (el as HTMLElement | null)
  if (node) goalRefs.set(value, node)
  else goalRefs.delete(value)
}

const onGoalKeydown = (event: KeyboardEvent) => {
  const order = goals.value.map(option => option.value)
  const index = order.indexOf(goal.value)
  let next = index
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % order.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + order.length) % order.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = order.length - 1
  else return
  event.preventDefault()
  const value = order[next]
  if (!value) return
  goal.value = value
  goalRefs.get(value)?.focus()
}
</script>
