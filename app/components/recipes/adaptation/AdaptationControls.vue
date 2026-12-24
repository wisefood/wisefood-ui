<template>
  <!--
    The three questions an adaptation is asked: what to improve, what budget to
    keep to, and how much time it may take. The goals are toggle buttons, at
    least one on; budget and time are selects. Used by the recipe page, the
    analyser and FoodChat's adapt modal, so all ask the same way.
  -->
  <div class="space-y-3">
    <div
      role="group"
      :aria-label="t('recipeWrangler.detail.adaptation.goalLabel')"
      :data-flows="flowsAnchor"
      class="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-900/40"
    >
      <button
        v-for="option in goalOptions"
        :key="option.value"
        type="button"
        :aria-pressed="goals.includes(option.value)"
        :class="[
          'min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brandg-500 pointer-coarse:min-h-11',
          goals.includes(option.value)
            ? 'bg-brandg-500 text-white'
            : 'text-zinc-600 hover:bg-zinc-200 dark:text-zinc-300 dark:hover:bg-zinc-700'
        ]"
        @click="goals = toggleGoal(goals, option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
      <label
        v-if="!goals.includes('cost')"
        class="flex min-w-0 items-center gap-2"
      >
        <span class="w-14 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
          {{ t('recipeWrangler.detail.adaptation.budgetLabel') }}
        </span>
        <USelect
          v-model="cost"
          :items="costItems"
          :aria-label="t('recipeWrangler.detail.adaptation.budgetLabel')"
          class="min-w-0 flex-1"
        />
      </label>
      <label class="flex min-w-0 items-center gap-2">
        <span class="w-14 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
          {{ t('recipeWrangler.detail.adaptation.timeLabel') }}
        </span>
        <USelect
          v-model="time"
          :items="timeItems"
          :aria-label="t('recipeWrangler.detail.adaptation.timeLabel')"
          class="min-w-0 flex-1"
        />
      </label>
    </div>

    <!-- What the suggestions are checked against -->
    <p
      v-if="restrictions !== undefined"
      class="text-xs text-zinc-500 dark:text-zinc-400"
    >
      <template v-if="respectedText">
        {{ respectedText }}
      </template>
      <template v-else>
        {{ t('recipeWrangler.detail.adaptation.forYouHint') }}
        <NuxtLink
          to="/my-profile"
          class="font-medium text-brandg-700 underline underline-offset-2 hover:text-brandg-900 dark:text-brandg-300 dark:hover:text-brandg-100"
        >
          {{ t('recipeWrangler.detail.adaptation.forYouLink') }}
        </NuxtLink>
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptationCost, RecipeAdaptationGoal, RecipeAdaptationTime } from '~/services/recipeApi'
import type { MemberRestrictions } from '~/composables/useMemberRestrictions'
import { ADAPTATION_GOALS, toggleGoal } from '~/utils/adaptation'
import { allergenLabel } from '~/utils/allergens'

const goals = defineModel<RecipeAdaptationGoal[]>('goals', { required: true })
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

const GOAL_LABELS: Record<RecipeAdaptationGoal, string> = {
  nutrition: 'goalNutrition',
  sustainability: 'goalSustainability',
  cost: 'goalCost'
}

const goalOptions = computed(() => ADAPTATION_GOALS.map(value => ({
  value,
  label: t(`recipeWrangler.detail.adaptation.${GOAL_LABELS[value]}`)
})))

const costItems = computed(() => (['any', 'same'] as RecipeAdaptationCost[]).map(value => ({
  value,
  label: t(`recipeWrangler.detail.adaptation.budget.${value}`)
})))

const timeItems = computed(() => (['any', 'same', 'faster'] as RecipeAdaptationTime[]).map(value => ({
  value,
  label: t(`recipeWrangler.detail.adaptation.time.${value}`)
})))

const respectedText = computed(() => {
  const allergens = (props.restrictions?.allergens ?? []).map(a => allergenLabel(a, t, te))
  const diet = props.restrictions?.diet
  const dietLabel = diet ? (te(`recipeWrangler.detail.adaptation.diets.${diet}`) ? t(`recipeWrangler.detail.adaptation.diets.${diet}`) : diet) : ''
  const params = { allergens: allergens.join(', '), diet: dietLabel }
  if (allergens.length && dietLabel) return t('recipeWrangler.detail.adaptation.respectsBoth', params)
  if (allergens.length) return t('recipeWrangler.detail.adaptation.respectsAllergens', params)
  if (dietLabel) return t('recipeWrangler.detail.adaptation.respectsDiet', params)
  return ''
})
</script>
