<template>
  <!-- Today's figures and, once something changed, the figures after it. -->
  <div class="space-y-3">
    <div
      aria-live="polite"
      :aria-busy="simulation.calculating"
      class="space-y-3"
    >
      <table class="w-full text-sm tabular-nums">
        <caption class="sr-only">
          {{ ts('figuresCaption') }}
        </caption>
        <thead>
          <tr class="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            <th
              scope="col"
              class="py-1.5 pr-3 text-left font-normal"
            >
              {{ ta('perServingHead') }}
            </th>
            <th
              scope="col"
              class="px-3 py-1.5 text-right font-normal"
            >
              {{ result ? ta('before') : ts('now') }}
            </th>
            <th
              v-if="result"
              scope="col"
              class="py-1.5 pl-3 text-right font-normal"
            >
              {{ ta('after') }}
            </th>
          </tr>
        </thead>
        <tbody :class="['divide-y divide-zinc-100 dark:divide-zinc-800', simulation.calculating ? 'opacity-50' : '']">
          <tr
            v-for="row in rows"
            :key="row.key"
          >
            <th
              scope="row"
              class="py-1.5 pr-3 text-left font-normal text-zinc-600 dark:text-zinc-300"
            >
              {{ row.label }}
            </th>
            <td class="px-3 py-1.5 text-right text-zinc-500 dark:text-zinc-400">
              <span
                v-if="row.grade && row.before"
                :class="gradeBadge(row.before)"
              >{{ row.before }}</span>
              <template v-else>
                {{ row.before || '—' }}
              </template>
            </td>
            <td
              v-if="result"
              :class="['py-1.5 pl-3 text-right', verdictClass(row.verdict)]"
            >
              <span
                v-if="row.grade && row.after"
                :class="gradeBadge(row.after)"
              >{{ row.after }}</span>
              <template v-else>
                {{ row.after || '—' }}
              </template>
              <small
                v-if="row.verdict === 'worse'"
                class="ml-1 text-xs"
              >{{ ts('worse') }}</small>
              <span
                v-else-if="row.verdict === 'better'"
                class="sr-only"
              >({{ ta('better') }})</span>
            </td>
          </tr>
        </tbody>
      </table>

      <p
        v-if="simulation.calculating"
        class="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300"
      >
        <UIcon
          name="i-lucide-loader-2"
          class="h-4 w-4 animate-spin text-brandg-600 dark:text-brandg-400"
        />
        {{ ts('recalculating') }}
      </p>

      <div
        v-if="simulation.calculationError"
        class="space-y-2"
        role="alert"
      >
        <p class="text-sm text-zinc-700 dark:text-zinc-200">
          {{ simulation.calculationError.message }}
        </p>
        <UButton
          v-if="simulation.calculationError.retryable"
          color="neutral"
          variant="outline"
          @click="simulation.retry()"
        >
          {{ ta('retry') }}
        </UButton>
      </div>

      <p
        v-if="!simulation.hasEdits"
        class="text-sm text-zinc-500 dark:text-zinc-400"
      >
        {{ ts('hint') }}
      </p>

      <template v-if="result">
        <p
          v-if="result.cost"
          class="text-sm text-zinc-800 dark:text-zinc-100"
        >
          {{ ts(`cost.${result.cost.change}`) }}
        </p>
        <p
          v-for="allergen in result.allergens_added"
          :key="allergen"
          class="text-sm font-medium text-amber-800 dark:text-amber-300"
        >
          {{ ts('addsAllergen', { allergen: allergenName(allergen) }) }}
        </p>
        <ul
          v-if="problems.length"
          class="space-y-0.5 border-l-2 border-amber-500 pl-3 text-sm text-amber-800 dark:text-amber-300"
        >
          <li
            v-for="problem in problems"
            :key="problem"
          >
            {{ problem }}
          </li>
        </ul>
      </template>
    </div>

    <p
      v-if="simulation.data?.note"
      class="text-xs text-zinc-500 dark:text-zinc-400"
    >
      {{ ts('note') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeSimulation } from '~/composables/useRecipeSimulation'
import type { RecipeSimulationSummary } from '~/services/recipeApi'
import { formatAdaptGrade } from '~/utils/adaptation'
import { allergenLabel } from '~/utils/allergens'
import { getNutriScoreColorBg } from '~/utils/nutriScore'

const props = defineProps<{ simulation: RecipeSimulation }>()

const { t, te, locale } = useI18n()
const ts = (key: string, params: Record<string, unknown> = {}) => t(`recipeWrangler.detail.simulate.${key}`, params)
const ta = (key: string) => t(`recipeWrangler.detail.adaptation.${key}`)

const result = computed(() => props.simulation.result)

type Verdict = 'better' | 'worse' | null

/** Marked only when a figure moved by at least 5 % of where it started. */
const verdict = (before: number | null | undefined, after: number | null | undefined, moreIsBetter: boolean): Verdict => {
  if (typeof before !== 'number' || typeof after !== 'number' || before === after) return null
  if (before !== 0 && Math.abs(after - before) / Math.abs(before) < 0.05) return null
  return (after > before) === moreIsBetter ? 'better' : 'worse'
}

const verdictClass = (value: Verdict) => {
  if (value === 'better') return 'font-semibold text-brandg-700 dark:text-brandg-300'
  if (value === 'worse') return 'text-zinc-600 dark:text-zinc-400'
  return 'text-zinc-900 dark:text-zinc-100'
}

const NUTRIENTS = [
  { key: 'energy_kcal', unit: 'kcal', digits: 0, label: 'energy', more: false },
  { key: 'sugar_g', unit: 'g', digits: 1, label: 'sugar', more: false },
  { key: 'saturated_fat_g', unit: 'g', digits: 1, label: 'saturatedFat', more: false },
  { key: 'sodium_mg', unit: 'mg', digits: 0, label: 'sodium', more: false },
  { key: 'fibre_g', unit: 'g', digits: 1, label: 'fibre', more: true },
  { key: 'protein_g', unit: 'g', digits: 1, label: 'protein', more: true }
]

const figure = (value: number | null | undefined, unit: string, digits: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? `${new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(value)} ${unit}`
    : ''

// A = best, so a later letter is worse.
const gradeVerdict = (before: string, after: string): Verdict => {
  if (!before || !after || before === after) return null
  return after < before ? 'better' : 'worse'
}

const rows = computed(() => {
  const before: RecipeSimulationSummary | undefined = result.value?.before ?? props.simulation.data?.baseline
  if (!before) return []
  const after = result.value?.after
  const gradeBefore = formatAdaptGrade(before.nutri_score)
  const gradeAfter = formatAdaptGrade(after?.nutri_score)
  return [
    { key: 'grade', grade: true, label: ta('metricNutriScore'), before: gradeBefore, after: gradeAfter, verdict: gradeVerdict(gradeBefore, gradeAfter) },
    ...NUTRIENTS.map(n => ({
      key: n.key,
      grade: false,
      label: ta(`nutrients.${n.label}`),
      before: figure(before.per_serving?.[n.key], n.unit, n.digits),
      after: figure(after?.per_serving?.[n.key], n.unit, n.digits),
      verdict: verdict(before.per_serving?.[n.key], after?.per_serving?.[n.key], n.more)
    })),
    {
      key: 'co2e',
      grade: false,
      label: ta('metricCo2e'),
      before: figure(before.co2e_kg_per_serving, 'kg', 2),
      after: figure(after?.co2e_kg_per_serving, 'kg', 2),
      verdict: verdict(before.co2e_kg_per_serving, after?.co2e_kg_per_serving, false)
    }
  ]
})

const gradeBadge = (grade: string) =>
  ['inline-flex h-6 w-6 items-center justify-center rounded text-xs font-black', getNutriScoreColorBg(grade), grade === 'C' ? 'text-zinc-900' : 'text-white']

const allergenName = (code: string) => allergenLabel(code, t, te).toLocaleLowerCase(locale.value)

// The backend words these in English: "<food>: contains allergen <code> (user
// restriction)" or "<food>: not <diet> (user restriction)".
const problems = computed(() => (result.value?.user_restriction_problems ?? []).map((raw) => {
  const allergen = /^(.*): contains allergen (\S+) \(user restriction\)$/.exec(raw)
  if (allergen) return ts('problemAllergen', { food: allergen[1], allergen: allergenName(allergen[2] ?? '') })
  const diet = /^(.*): not (\S+) \(user restriction\)$/.exec(raw)
  if (diet) {
    const key = `recipeWrangler.detail.adaptation.diets.${diet[2]}`
    return ts('problemDiet', { food: diet[1], diet: te(key) ? t(key) : diet[2] })
  }
  return raw
}))
</script>
