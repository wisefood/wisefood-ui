<template>
  <!--
    One RecipeWrangler adaptation, whatever the goal. The answer is decided by
    `status`, `reason_code` and `alternatives` (see adaptationView), and every
    sentence of explanation is the backend's own `reason`: the code is only
    ever used to choose a heading. `benefit.tip` is never shown, because the
    backend fills it with raw food-database names.

    Loading, "still working" and a failed request are drawn here too, so the
    panel keeps its height while an answer is on its way. The caller puts its
    Save button in the `actions` slot, which only shows for a result that found
    a change. Nothing here is a card: the dialog around it is the one container.
  -->
  <div
    class="min-h-32 space-y-4"
    :aria-busy="loading"
  >
    <!-- Loading, and "still working" while the backend polls -->
    <div
      v-if="loading"
      class="space-y-4 py-1"
      role="status"
      aria-live="polite"
    >
      <p class="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <UIcon
          name="i-lucide-loader-2"
          class="h-4 w-4 animate-spin text-brandg-600 dark:text-brandg-400"
        />
        {{ pending ? ta('stillWorking') : (loadingText || ta('loading')) }}
      </p>
      <p
        v-if="pending"
        class="text-xs text-zinc-500 dark:text-zinc-400"
      >
        {{ ta('pending') }}
      </p>
      <div class="space-y-3">
        <USkeleton class="h-6 w-4/5 rounded" />
        <USkeleton class="h-4 w-3/5 rounded" />
        <div class="space-y-2 pt-2">
          <USkeleton class="h-5 w-full rounded" />
          <USkeleton class="h-5 w-full rounded" />
          <USkeleton class="h-5 w-full rounded" />
        </div>
      </div>
    </div>

    <!-- The request failed -->
    <div
      v-else-if="error"
      class="space-y-3 py-2"
      role="alert"
    >
      <p class="text-sm text-zinc-700 dark:text-zinc-200">
        {{ error }}
      </p>
      <UButton
        v-if="retryable"
        color="neutral"
        variant="outline"
        @click="emit('retry')"
      >
        {{ ta('retry') }}
      </UButton>
    </div>

    <template v-else-if="adaptation">
      <!-- The recipe already breaks the member's restrictions -->
      <div
        v-if="view === 'not_suitable'"
        class="space-y-1.5 border-l-2 border-amber-500 pl-3"
      >
        <p class="text-sm font-medium text-amber-800 dark:text-amber-300">
          {{ adaptation.reason || ta('notSuitable') }}
        </p>
        <ul
          v-if="adaptation.offending?.length"
          class="list-disc space-y-0.5 pl-4 text-sm text-zinc-700 dark:text-zinc-200"
        >
          <li
            v-for="line in adaptation.offending"
            :key="line"
          >
            {{ line }}
          </li>
        </ul>
      </div>

      <!-- Nothing worth changing -->
      <div
        v-else-if="view === 'nothing'"
        class="space-y-1"
      >
        <h3 :class="headingClass">
          {{ ta(adaptation.status === 'not_scored' ? 'notScored' : 'noSuggestion') }}
        </h3>
        <p
          v-if="adaptation.reason"
          class="text-sm text-zinc-600 dark:text-zinc-300"
        >
          {{ adaptation.reason }}
        </p>
      </div>

      <!-- Already healthy: good news, not an error -->
      <div
        v-else-if="view === 'already_healthy'"
        class="space-y-4"
      >
        <div class="space-y-1">
          <h3 :class="headingClass">
            {{ adaptation.alternatives?.length ? ta('alreadyHealthyMore') : ta('alreadyHealthy') }}
          </h3>
          <p
            v-if="adaptation.reason"
            class="text-sm text-zinc-600 dark:text-zinc-300"
          >
            {{ adaptation.reason }}
          </p>
        </div>
        <RecipesAdaptationAlternativeRow
          v-if="adaptation.alternatives?.length"
          :alternatives="adaptation.alternatives"
          :region="gradeRegion"
        />
      </div>

      <!-- Similar recipes instead of a swap -->
      <div
        v-else-if="view === 'alternatives'"
        class="space-y-3"
      >
        <div class="space-y-1">
          <h3 :class="headingClass">
            {{ ta('alternativesTitle') }}
          </h3>
          <p
            v-if="adaptation.reason"
            class="text-sm text-zinc-600 dark:text-zinc-300"
          >
            {{ adaptation.reason }}
          </p>
        </div>
        <RecipesAdaptationAlternativeRow
          :alternatives="adaptation.alternatives ?? []"
          :region="gradeRegion"
        />
      </div>

      <!-- Serve it with: the recipe stays as it is -->
      <div
        v-else-if="view === 'serve_with' && adaptation.serve_with"
        class="space-y-5"
      >
        <div class="space-y-1.5">
          <h3 class="text-lg font-semibold leading-snug text-zinc-900 dark:text-white">
            <span translate="yes">{{ ta('serveWithTitle', { food: adaptation.serve_with.food }) }}</span>
            <span
              v-if="typeof adaptation.serve_with.grams_per_serving === 'number'"
              class="font-normal text-zinc-600 dark:text-zinc-300"
            >
              ({{ ta('serveWithGrams', { grams: Math.round(adaptation.serve_with.grams_per_serving) }) }})
            </span>
          </h3>
          <p
            v-if="adaptation.serve_with.explanation"
            class="text-sm text-zinc-700 dark:text-zinc-200"
          >
            {{ adaptation.serve_with.explanation }}
          </p>
          <p
            v-if="adaptation.serve_with.note"
            class="text-sm text-zinc-500 dark:text-zinc-400"
          >
            {{ adaptation.serve_with.note }}
          </p>
        </div>
        <div
          v-if="adaptation.alternatives?.length"
          class="space-y-3"
        >
          <h3 :class="headingClass">
            {{ ta('alternativesTitle') }}
          </h3>
          <RecipesAdaptationAlternativeRow
            :alternatives="adaptation.alternatives"
            :region="gradeRegion"
          />
        </div>
      </div>

      <!-- A change was found -->
      <div
        v-else-if="view === 'adapted' && adaptation.adapted"
        class="space-y-5"
      >
        <div class="space-y-1.5">
          <p
            v-for="line in headlines"
            :key="line"
            class="text-lg font-semibold leading-snug text-zinc-900 dark:text-white"
          >
            {{ line }}
          </p>
          <p
            v-if="adaptation.cost_check === 'lower'"
            class="text-sm text-zinc-700 dark:text-zinc-200"
          >
            {{ ta('costCheck.lower') }}
          </p>
          <p
            v-if="adaptation.reason"
            class="text-sm text-zinc-600 dark:text-zinc-300"
          >
            {{ adaptation.reason }}
          </p>
          <p
            v-if="metaLine"
            class="text-xs text-zinc-500 dark:text-zinc-400"
          >
            {{ metaLine }}
          </p>
        </div>

        <!-- Key figures, before and after -->
        <table
          v-if="figureRows.length || gradeRow"
          class="w-full text-sm tabular-nums"
        >
          <caption class="sr-only">
            {{ ta('figuresCaption') }}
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
                {{ ta('before') }}
              </th>
              <th
                scope="col"
                class="py-1.5 pl-3 text-right font-normal"
              >
                {{ ta('after') }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-100 dark:divide-zinc-800">
            <tr v-if="gradeRow">
              <th
                scope="row"
                class="py-1.5 pr-3 text-left font-normal text-zinc-600 dark:text-zinc-300"
              >
                {{ ta('metricNutriScore') }}
              </th>
              <td class="px-3 py-1.5 text-right">
                <span :class="gradeBadge(gradeRow.before)">{{ gradeRow.before }}</span>
              </td>
              <td class="py-1.5 pl-3 text-right">
                <span :class="gradeBadge(gradeRow.after)">{{ gradeRow.after }}</span>
              </td>
            </tr>
            <tr
              v-for="row in figureRows"
              :key="row.key"
            >
              <th
                scope="row"
                class="py-1.5 pr-3 text-left font-normal text-zinc-600 dark:text-zinc-300"
              >
                {{ row.label }}
              </th>
              <td class="px-3 py-1.5 text-right text-zinc-500 dark:text-zinc-400">
                {{ row.before }}
              </td>
              <td :class="['py-1.5 pl-3 text-right', row.better ? 'font-semibold text-brandg-700 dark:text-brandg-300' : 'text-zinc-900 dark:text-zinc-100']">
                {{ row.after }}
                <span
                  v-if="row.better"
                  class="sr-only"
                >({{ ta('better') }})</span>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- New title, when the goal renamed the dish -->
        <p
          v-if="titleChanged"
          class="text-sm text-zinc-700 dark:text-zinc-200"
        >
          <span class="text-zinc-500 dark:text-zinc-400">{{ ta('newTitle') }}:</span>
          <span class="ml-1 font-semibold">{{ adaptation.adapted.title }}</span>
        </p>

        <!-- What changes -->
        <section
          v-if="changes.length"
          class="space-y-2"
        >
          <h3 :class="headingClass">
            {{ ta('swapsTitle') }}
          </h3>
          <ul class="space-y-2">
            <li
              v-for="(change, index) in changes"
              :key="`${change.from}-${change.to}-${index}`"
              class="text-sm"
            >
              <span
                v-if="change.from"
                class="block text-zinc-400 line-through dark:text-zinc-500"
              >{{ change.from }}</span>
              <span class="block text-zinc-900 dark:text-zinc-100">{{ change.to }}</span>
            </li>
          </ul>
        </section>

        <!-- Cooking hints for this swap -->
        <section
          v-if="notes.length"
          class="space-y-2"
        >
          <h3 :class="headingClass">
            {{ ta('notesTitle') }}
          </h3>
          <ul class="list-disc space-y-1 pl-5 text-sm text-zinc-700 marker:text-zinc-400 dark:text-zinc-200">
            <li
              v-for="note in notes"
              :key="note"
            >
              {{ note }}
            </li>
          </ul>
        </section>

        <!-- Where the recipe is not shown in place (FoodChat), the changed steps and the whole recipe fold out here -->
        <template v-if="!canViewAdapted">
          <ul
            v-if="changedSteps.length"
            class="space-y-1.5"
          >
            <li
              v-for="row in changedSteps"
              :key="row.index"
              class="border-l-2 border-brandg-500 pl-3 text-sm text-zinc-800 dark:text-zinc-100"
            >
              <span class="font-semibold">{{ ta('stepLabel', { n: row.index + 1 }) }}.</span>
              {{ row.text }}
            </li>
          </ul>

          <details class="group">
            <summary class="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-zinc-700 hover:text-brandg-700 dark:text-zinc-200 dark:hover:text-brandg-300">
              <UIcon
                name="i-lucide-chevron-right"
                class="h-4 w-4 transition-transform group-open:rotate-90"
              />
              {{ ta('showFull') }}
            </summary>
            <div class="mt-3 space-y-4">
              <div>
                <p class="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">
                  {{ ta('fullIngredients') }}
                </p>
                <ul class="space-y-0.5">
                  <li
                    v-for="(line, index) in adaptation.adapted.lines"
                    :key="`l-${index}`"
                    :class="['text-sm', changedLineSet.has(index) ? 'border-l-2 border-brandg-500 pl-2 font-medium text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300']"
                  >
                    {{ line }}
                  </li>
                </ul>
              </div>
              <div v-if="adaptation.adapted.steps?.length">
                <p class="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">
                  {{ ta('fullSteps') }}
                </p>
                <ol class="space-y-1">
                  <li
                    v-for="(step, index) in adaptation.adapted.steps"
                    :key="`s-${index}`"
                    :class="['text-sm', changedStepSet.has(index) ? 'border-l-2 border-brandg-500 pl-2 font-medium text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-300']"
                  >
                    <span class="mr-1 font-semibold">{{ index + 1 }}.</span>{{ step }}
                  </li>
                </ol>
              </div>
            </div>
          </details>
        </template>

        <!-- Show it in place, and Save (or whatever the caller offers) -->
        <div
          v-if="canViewAdapted || $slots.actions"
          class="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-700"
        >
          <UButton
            v-if="canViewAdapted"
            :color="viewingAdapted ? 'neutral' : 'primary'"
            :variant="viewingAdapted ? 'outline' : 'solid'"
            data-flows="recipes-adapt-view"
            @click="emit('toggle-adapted')"
          >
            {{ ta(viewingAdapted ? 'backToOriginal' : 'showAdapted') }}
          </UButton>
          <div
            v-if="$slots.actions"
            class="ml-auto min-w-0"
          >
            <slot name="actions" />
          </div>
        </div>
      </div>
    </template>

    <p
      v-if="!loading && !error && homeRegionNote"
      class="text-xs text-zinc-500 dark:text-zinc-400"
    >
      {{ homeRegionNote }}
    </p>

    <p
      v-if="!loading && !error && restrictionsNote"
      class="text-xs text-zinc-500 dark:text-zinc-400"
    >
      {{ restrictionsNote }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptation } from '~/services/recipeApi'
import { allergenLabel } from '~/utils/allergens'
import { adaptationGrades, adaptationHeadlines, adaptationNotes, adaptationView } from '~/utils/adaptation'
import { localiseReason } from '~/utils/adaptationReasons'
import { getNutriScoreColorBg } from '~/utils/nutriScore'

const props = withDefaults(defineProps<{
  /** Null while nothing has been asked yet. */
  adaptation?: RecipeAdaptation | null
  loading?: boolean
  /** What to say while loading, when it is not the usual wait. */
  loadingText?: string
  /** Whether a failed request is worth asking again. */
  retryable?: boolean
  /** The backend answered "still working" at least once for this request. */
  pending?: boolean
  error?: string | null
  /** The region the page is in; the answer's own region can differ (`region_fallback`). */
  region?: string | null
  /** The page can swap the recipe below into the adapted version. */
  canViewAdapted?: boolean
  viewingAdapted?: boolean
}>(), {
  adaptation: null,
  loading: false,
  loadingText: '',
  retryable: true,
  pending: false,
  error: null,
  region: null,
  canViewAdapted: false,
  viewingAdapted: false
})

const emit = defineEmits<{ 'retry': [], 'toggle-adapted': [] }>()

const { t, te, locale } = useI18n()
const ta = (key: string, params: Record<string, unknown> = {}) => t(`recipeWrangler.detail.adaptation.${key}`, params)

const view = computed(() => props.adaptation ? adaptationView(props.adaptation) : 'nothing')

// Similar recipes carry the Nutri-Score of the region the answer was worked out for.
const gradeRegion = computed(() => props.adaptation?.region || props.region)

const formatNum = (value: number, digits = 2) =>
  new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(value)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const headingClass = 'font-claude text-base font-semibold text-zinc-900 dark:text-white'

// --- Headline -------------------------------------------------------------

const headlines = computed(() => adaptationHeadlines(
  props.adaptation,
  reason => localiseReason(reason, t, te),
  (from, to) => ta('useInstead', { from, to })
))

// --- Before and after ---------------------------------------------------

const grades = computed(() => adaptationGrades(props.adaptation))

// Only when the letter moves.
const gradeRow = computed(() => {
  const { before, after } = grades.value
  return before && after && before !== after ? { before, after } : null
})

const gradeBadge = (grade: string) =>
  ['inline-flex h-6 w-6 items-center justify-center rounded text-xs font-black', getNutriScoreColorBg(grade), grade === 'C' ? 'text-zinc-900' : 'text-white']

const metric = computed(() => {
  const m = props.adaptation?.benefit?.metric
  return m && isNumber(m.before) && isNumber(m.after) ? m : null
})

const isCo2Metric = computed(() => {
  const m = metric.value
  if (!m) return false
  return /co2/i.test(`${m.name ?? ''} ${m.unit ?? ''}`) || (!m.name && props.adaptation?.mode === 'sustainability')
})

const metricUnit = computed(() => {
  if (isCo2Metric.value) return 'kg CO₂e'
  return /_(g|mg|kcal|ug)$/.exec(metric.value?.name || '')?.[1] ?? ''
})

const metricLabel = computed(() => {
  if (isCo2Metric.value) return ta('metricCo2e')
  const name = String(metric.value?.name || '').replace(/_(g|mg|kcal|ug)$/, '').replace(/_/g, ' ')
  return name ? `${name.charAt(0).toUpperCase()}${name.slice(1)}` : ta('metricOther')
})

// Higher is better for these; for everything else lower is.
const MORE_IS_BETTER = new Set(['protein_g', 'fibre_g', 'fiber_g'])
const NUTRIENT_ROWS: Array<{ key: string, unit: string, digits: number, label: string }> = [
  { key: 'energy_kcal', unit: 'kcal', digits: 0, label: 'energy' },
  { key: 'protein_g', unit: 'g', digits: 1, label: 'protein' },
  { key: 'fibre_g', unit: 'g', digits: 1, label: 'fibre' },
  { key: 'saturated_fat_g', unit: 'g', digits: 1, label: 'saturatedFat' },
  { key: 'sugar_g', unit: 'g', digits: 1, label: 'sugar' },
  { key: 'sodium_mg', unit: 'mg', digits: 0, label: 'sodium' }
]

/** A row is marked only when it moved the good way by at least 5 % of where it started. */
const improved = (before: number, after: number, moreIsBetter: boolean): boolean => {
  const delta = moreIsBetter ? after - before : before - after
  if (delta <= 0) return false
  return before === 0 || delta / Math.abs(before) >= 0.05
}

type FigureRow = { key: string, label: string, before: string, after: string, better: boolean }

const figureRows = computed(() => {
  const rows: FigureRow[] = []
  const m = metric.value
  const unit = (u: string) => (u ? ` ${u}` : '')
  const nutrientFigures: FigureRow[] = []
  const before = props.adaptation?.nutrients_per_serving?.before
  const after = props.adaptation?.nutrients_per_serving?.after
  if (before && after) {
    for (const spec of NUTRIENT_ROWS) {
      const b = before[spec.key]
      const a = after[spec.key]
      if (!isNumber(b) || !isNumber(a)) continue
      nutrientFigures.push({
        key: spec.key,
        label: ta(`nutrients.${spec.label}`),
        before: `${formatNum(b, spec.digits)}${unit(spec.unit)}`,
        after: `${formatNum(a, spec.digits)}${unit(spec.unit)}`,
        better: improved(b, a, MORE_IS_BETTER.has(spec.key))
      })
    }
  }
  // CO₂e first for a climate answer; any other headline metric is already one of the nutrients.
  if (m && isNumber(m.before) && isNumber(m.after) && (isCo2Metric.value || !nutrientFigures.length)) {
    rows.push({
      key: 'metric',
      label: metricLabel.value,
      before: `${formatNum(m.before)}${unit(metricUnit.value)}`,
      after: `${formatNum(m.after)}${unit(metricUnit.value)}`,
      better: improved(m.before, m.after, false)
    })
  }
  // A percentage is all some answers know about the footprint.
  const co2Pct = props.adaptation?.benefit?.metric?.co2_change_pct
  if (isNumber(co2Pct) && !rows.some(() => isCo2Metric.value)) {
    nutrientFigures.push({
      key: 'footprint',
      label: ta('footprint'),
      before: '',
      after: new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' })
        .format(co2Pct / 100).replace('-', '−'),
      better: co2Pct <= -5
    })
  }
  return [...rows, ...nutrientFigures]
})

// --- What changes ---------------------------------------------------------

const titleChanged = computed(() => {
  const next = props.adaptation?.adapted?.title
  const prev = props.adaptation?.original?.title
  return Boolean(next && prev && next !== prev)
})

const changedLineSet = computed(() => new Set(props.adaptation?.adapted?.changed_positions ?? []))
const changedStepSet = computed(() => new Set(props.adaptation?.adapted?.changed_steps ?? []))

// The changed ingredient lines, old and new, when the answer marks them; else
// the backend's own from/to pairs. A time swap (dried to tinned) can have
// neither, and then there is no list.
const changes = computed(() => {
  const lines = (props.adaptation?.adapted?.changed_positions ?? [])
    .map(index => ({
      from: props.adaptation?.original?.lines?.[index] ?? '',
      to: props.adaptation?.adapted?.lines?.[index] ?? ''
    }))
    .filter(pair => pair.to && pair.from !== pair.to)
  if (lines.length) return lines
  return (props.adaptation?.benefit?.swap ?? [])
    .map(pair => ({ from: String(pair?.from || ''), to: String(pair?.to || '') }))
    .filter(pair => pair.to)
})

const changedSteps = computed(() =>
  (props.adaptation?.adapted?.changed_steps ?? [])
    .map(index => ({ index, text: props.adaptation?.adapted?.steps?.[index] ?? '' }))
    .filter(row => row.text)
)

const notes = computed(() => {
  const seen = new Set<string>()
  return (props.adaptation ? adaptationNotes(props.adaptation) : []).filter((note) => {
    const key = note.trim().toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
})

// One muted line: the goal it serves alone, the cost check, and the caveats.
const metaLine = computed(() => {
  const out: string[] = []
  const a = props.adaptation
  if (!a) return ''
  const oneGoal = a.benefit?.one_goal
  if (oneGoal === 'nutrition' || oneGoal === 'sustainability') {
    out.push(ta(oneGoal === 'nutrition' ? 'oneGoalNutrition' : 'oneGoalSustainability'))
  }
  if (a.cost_check && ['same', 'changed', 'unknown'].includes(a.cost_check)) out.push(ta(`costCheck.${a.cost_check}`))
  const flags = a.provenance?.flags
  if (flags?.indicative) out.push(ta('flagIndicative'))
  if (flags?.unreviewed) out.push(ta('flagUnreviewed'))
  if (flags?.start_only) out.push(ta('flagStartOnly'))
  if (flags?.changes_dish_identity) out.push(ta('flagChangesDish'))
  return out.join(' · ')
})

// --- Footnotes --------------------------------------------------------------

// Some answers are stored for the recipe's home region only; asked in another
// region, the backend answers with that one and says so.
const regionName = (code: string): string => {
  const key = `recipeWrangler.detail.adaptation.regions.${code}`
  return te(key) ? t(key) : code
}

const homeRegionNote = computed(() => {
  const { region, requested_region: requested } = props.adaptation ?? {}
  if (!region || !requested || region === requested) return ''
  return ta('homeRegion', { home: regionName(region), requested: regionName(requested) })
})

const restrictionsNote = computed(() => {
  const applied = props.adaptation?.applied_restrictions
  const allergens = (applied?.allergens ?? []).map(a => allergenLabel(a, t, te)).join(', ')
  const diet = applied?.diet && te(`recipeWrangler.detail.adaptation.diets.${applied.diet}`)
    ? t(`recipeWrangler.detail.adaptation.diets.${applied.diet}`)
    : applied?.diet || ''
  if (allergens && diet) return ta('checkedBoth', { allergens, diet })
  if (allergens) return ta('checkedAllergens', { allergens })
  if (diet) return ta('checkedDiet', { diet })
  return ''
})
</script>
