<template>
  <!--
    One RecipeWrangler adaptation, whatever the goal. The answer is decided by
    `status`, `reason_code` and `alternatives` (see adaptationView), and every
    sentence of explanation is the backend's own `reason` / `tip`: the code is
    only ever used to choose a heading.

    Loading, "still working" and a failed request are drawn here too, in the
    same box, so the panel keeps its height while an answer is on its way.
    The caller puts its Save button in the `actions` slot, which only shows for
    a result that found a change.
  -->
  <div
    class="min-h-56 space-y-3"
    :aria-busy="loading"
  >
    <!-- Loading, and "still working" while the backend polls -->
    <div
      v-if="loading"
      class="space-y-4 py-1"
      role="status"
      aria-live="polite"
    >
      <p class="flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-300">
        <UIcon
          name="i-lucide-loader-2"
          class="h-4 w-4 animate-spin text-brandg-600 dark:text-brandg-400"
        />
        {{ ta(pending ? 'stillWorking' : 'loading') }}
      </p>
      <p
        v-if="pending"
        class="text-xs text-zinc-500 dark:text-zinc-400"
      >
        {{ ta('pending') }}
      </p>
      <div class="space-y-2.5">
        <USkeleton class="h-5 w-4/5 rounded-lg" />
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <USkeleton class="h-16 rounded-2xl" />
          <USkeleton class="h-16 rounded-2xl" />
          <USkeleton class="hidden h-16 rounded-2xl sm:block" />
        </div>
        <USkeleton class="h-4 w-3/5 rounded-lg" />
      </div>
    </div>

    <!-- The request failed -->
    <div
      v-else-if="error"
      class="flex flex-col items-center gap-3 py-8 text-center"
      role="alert"
    >
      <UIcon
        name="i-lucide-alert-circle"
        class="h-8 w-8 text-amber-500"
      />
      <p class="max-w-md text-sm text-zinc-700 dark:text-zinc-200">
        {{ error }}
      </p>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-rotate-cw"
        @click="emit('retry')"
      >
        {{ ta('retry') }}
      </UButton>
    </div>

    <template v-else-if="adaptation">
      <!-- The recipe already breaks the member's restrictions -->
      <div
        v-if="view === 'not_suitable'"
        class="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-900/20"
      >
        <div class="flex items-start gap-3">
          <UIcon
            name="i-lucide-triangle-alert"
            class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
          />
          <div class="min-w-0 space-y-2">
            <p class="text-sm font-medium text-amber-900 dark:text-amber-100">
              {{ adaptation.reason || ta('notSuitable') }}
            </p>
            <ul
              v-if="adaptation.offending?.length"
              class="list-disc space-y-0.5 pl-4 text-xs text-amber-900 dark:text-amber-100"
            >
              <li
                v-for="line in adaptation.offending"
                :key="line"
              >
                {{ line }}
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Nothing worth changing -->
      <div
        v-else-if="view === 'nothing'"
        class="flex items-start gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900/40"
      >
        <UIcon
          :name="adaptation.status === 'not_scored' ? 'i-lucide-circle-help' : 'i-lucide-info'"
          class="mt-0.5 h-5 w-5 shrink-0 text-zinc-400 dark:text-zinc-500"
        />
        <p class="text-sm text-zinc-700 dark:text-zinc-200">
          {{ adaptation.reason || ta(adaptation.status === 'not_scored' ? 'notScored' : 'noSuggestion') }}
        </p>
      </div>

      <!-- Already healthy: good news, not an error -->
      <div
        v-else-if="view === 'already_healthy'"
        class="space-y-4"
      >
        <div class="flex items-start gap-3 rounded-2xl border border-brandg-200 bg-brandg-50 p-4 dark:border-brandg-700 dark:bg-brandg-900/20">
          <UIcon
            name="i-lucide-badge-check"
            class="mt-0.5 h-6 w-6 shrink-0 text-brandg-600 dark:text-brandg-400"
          />
          <div class="min-w-0">
            <p class="text-sm font-semibold text-brandg-900 dark:text-brandg-100">
              {{ adaptation.alternatives?.length ? ta('alreadyHealthyMore') : ta('alreadyHealthy') }}
            </p>
            <p
              v-if="adaptation.reason"
              class="mt-0.5 text-sm text-zinc-700 dark:text-zinc-200"
            >
              {{ adaptation.reason }}
            </p>
          </div>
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
        <div>
          <h3 class="text-base font-semibold text-zinc-900 dark:text-white">
            {{ ta('alternativesTitle') }}
          </h3>
          <p
            v-if="adaptation.reason"
            class="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300"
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
        class="space-y-4"
      >
        <div class="rounded-2xl border border-brandg-200 bg-white p-4 dark:border-brandg-700 dark:bg-zinc-800 sm:p-5">
          <div class="flex items-start gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brandg-100 text-brandg-700 dark:bg-brandg-900/40 dark:text-brandg-300">
              <UIcon
                name="i-lucide-utensils"
                class="h-5 w-5"
              />
            </span>
            <div class="min-w-0 space-y-1.5">
              <p class="text-xs font-semibold uppercase tracking-wide text-brandg-700 dark:text-brandg-300">
                {{ ta('serveWithTitle') }}
              </p>
              <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-zinc-900 dark:text-white">
                <span translate="yes">{{ adaptation.serve_with.food }}</span>
                <span
                  v-if="typeof adaptation.serve_with.grams_per_serving === 'number'"
                  class="rounded-full bg-brandg-100 px-2 py-0.5 text-xs font-medium text-brandg-800 dark:bg-brandg-900/40 dark:text-brandg-200"
                >
                  {{ ta('serveWithGrams', { grams: Math.round(adaptation.serve_with.grams_per_serving) }) }}
                </span>
              </p>
              <p
                v-if="adaptation.serve_with.explanation"
                class="text-sm text-zinc-700 dark:text-zinc-200"
              >
                {{ adaptation.serve_with.explanation }}
              </p>
              <p
                v-if="adaptation.serve_with.note"
                class="text-xs text-zinc-500 dark:text-zinc-400"
              >
                {{ adaptation.serve_with.note }}
              </p>
            </div>
          </div>
        </div>
        <div
          v-if="adaptation.alternatives?.length"
          class="space-y-3"
        >
          <h3 class="text-base font-semibold text-zinc-900 dark:text-white">
            {{ ta('alternativesMore') }}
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
        class="space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800 sm:p-5"
      >
        <p
          v-if="adaptation.benefit?.tip"
          class="text-base font-semibold leading-snug text-zinc-900 dark:text-white"
        >
          {{ adaptation.benefit.tip }}
        </p>

        <!-- Badges: one goal only, cost check, flags -->
        <div
          v-if="badges.length"
          class="flex flex-wrap items-center gap-1.5"
        >
          <span
            v-for="badge in badges"
            :key="badge.key"
            :class="['inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-medium', badge.tone === 'good' ? 'bg-brandg-100 text-brandg-800 dark:bg-brandg-900/40 dark:text-brandg-200' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300']"
          >
            <UIcon
              v-if="badge.icon"
              :name="badge.icon"
              class="h-3 w-3"
            />
            {{ badge.label }}
          </span>
        </div>

        <!-- Before and after -->
        <dl
          v-if="tiles.length"
          class="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div
            v-for="tile in tiles"
            :key="tile.key"
            class="rounded-2xl bg-zinc-50 p-3.5 dark:bg-white/5"
          >
            <dt class="text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {{ tile.label }}
            </dt>
            <dd class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <template v-if="tile.kind === 'grade'">
                <span :class="['flex h-7 w-7 items-center justify-center rounded-md text-sm font-black', getNutriScoreColorBg(tile.before), tile.before === 'C' ? 'text-zinc-900' : 'text-white']">{{ tile.before }}</span>
                <UIcon
                  name="i-lucide-arrow-right"
                  class="h-4 w-4 text-brandg-500"
                />
                <span :class="['flex h-7 w-7 items-center justify-center rounded-md text-sm font-black', getNutriScoreColorBg(tile.after), tile.after === 'C' ? 'text-zinc-900' : 'text-white']">{{ tile.after }}</span>
              </template>
              <template v-else>
                <span class="font-mono text-zinc-600 dark:text-zinc-300">{{ tile.before }}</span>
                <UIcon
                  name="i-lucide-arrow-right"
                  class="h-4 w-4 text-brandg-500"
                />
                <span class="font-mono font-semibold text-brandg-700 dark:text-brandg-300">{{ tile.after }}</span>
                <span
                  v-if="tile.change"
                  class="rounded bg-brandg-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-brandg-800 dark:bg-brandg-900/40 dark:text-brandg-200"
                >{{ tile.change }}</span>
              </template>
            </dd>
          </div>
        </dl>

        <!-- Nutrients per serving, before and after -->
        <div v-if="nutrientRows.length">
          <p class="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {{ ta('nutrientsTitle') }}
          </p>
          <ul class="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            <li
              v-for="row in nutrientRows"
              :key="row.key"
              class="flex items-baseline justify-between gap-2 border-b border-zinc-100 py-1 text-xs dark:border-zinc-700/60"
            >
              <span class="text-zinc-500 dark:text-zinc-400">{{ row.label }}</span>
              <span class="flex items-baseline gap-1 font-mono text-zinc-700 dark:text-zinc-200">
                {{ row.before }}
                <span class="text-zinc-400">→</span>
                <span :class="row.tone === 'good' ? 'font-semibold text-brandg-700 dark:text-brandg-300' : row.tone === 'bad' ? 'font-semibold text-amber-700 dark:text-amber-300' : ''">{{ row.after }}</span>
              </span>
            </li>
          </ul>
        </div>

        <!-- New title, when the goal renamed the dish -->
        <p
          v-if="titleChanged"
          class="text-sm text-zinc-700 dark:text-zinc-200"
        >
          <span class="text-xs text-zinc-500 dark:text-zinc-400">{{ ta('newTitle') }}</span>
          <span class="ml-1.5 font-semibold text-brandg-700 dark:text-brandg-300">{{ adaptation.adapted.title }}</span>
        </p>

        <!-- What changes -->
        <div v-if="swapChips.length">
          <p class="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {{ ta('swapsTitle') }}
          </p>
          <ul class="flex flex-wrap gap-2">
            <li
              v-for="(chip, index) in swapChips"
              :key="`${chip.from}-${chip.to}-${index}`"
              class="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl border border-brandg-200 bg-brandg-50 px-3 py-1.5 text-sm dark:border-brandg-700 dark:bg-brandg-900/20"
            >
              <span
                v-if="chip.from"
                class="text-zinc-500 line-through dark:text-zinc-400"
              >{{ chip.from }}</span>
              <UIcon
                v-if="chip.from"
                name="i-lucide-arrow-right"
                class="h-3.5 w-3.5 shrink-0 text-brandg-600 dark:text-brandg-400"
              />
              <span class="font-semibold text-brandg-800 dark:text-brandg-200">{{ chip.to }}</span>
            </li>
          </ul>
        </div>

        <!-- Cooking hints for this swap -->
        <div v-if="notes.length">
          <p class="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {{ ta('notesTitle') }}
          </p>
          <ul class="space-y-1">
            <li
              v-for="note in notes"
              :key="note"
              class="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-200"
            >
              <UIcon
                name="i-lucide-chef-hat"
                class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brandg-600 dark:text-brandg-400"
              />
              {{ note }}
            </li>
          </ul>
        </div>

        <!-- Where the recipe is not shown in place (FoodChat), the changed steps and the whole recipe fold out here -->
        <template v-if="!canViewAdapted">
          <ul
            v-if="changedSteps.length"
            class="space-y-1.5"
          >
            <li
              v-for="row in changedSteps"
              :key="row.index"
              class="rounded-lg bg-brandg-50 px-3 py-2 text-sm text-zinc-800 dark:bg-brandg-900/20 dark:text-zinc-100"
            >
              <span class="block text-[0.625rem] font-semibold uppercase tracking-wide text-brandg-700 dark:text-brandg-300">
                {{ ta('stepLabel', { n: row.index + 1 }) }}
              </span>
              {{ row.text }}
            </li>
          </ul>

          <details class="group rounded-lg border border-zinc-100 dark:border-zinc-700">
            <summary class="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-600 hover:text-brandg-700 dark:text-zinc-300 dark:hover:text-brandg-300">
              <UIcon
                name="i-lucide-chevron-right"
                class="h-3.5 w-3.5 transition-transform group-open:rotate-90"
              />
              {{ ta('showFull') }}
            </summary>
            <div class="space-y-3 px-3 pb-3">
              <div>
                <p class="mb-1 text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  {{ ta('fullIngredients') }}
                </p>
                <ul class="space-y-0.5">
                  <li
                    v-for="(line, index) in adaptation.adapted.lines"
                    :key="`l-${index}`"
                    :class="['rounded px-1.5 py-0.5 text-xs', changedLineSet.has(index) ? 'bg-brandg-50 font-medium text-brandg-800 dark:bg-brandg-900/20 dark:text-brandg-200' : 'text-zinc-600 dark:text-zinc-300']"
                  >
                    {{ line }}
                  </li>
                </ul>
              </div>
              <div v-if="adaptation.adapted.steps?.length">
                <p class="mb-1 text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  {{ ta('fullSteps') }}
                </p>
                <ol class="space-y-1">
                  <li
                    v-for="(step, index) in adaptation.adapted.steps"
                    :key="`s-${index}`"
                    :class="['rounded px-1.5 py-1 text-xs', changedStepSet.has(index) ? 'bg-brandg-50 font-medium text-brandg-800 dark:bg-brandg-900/20 dark:text-brandg-200' : 'text-zinc-600 dark:text-zinc-300']"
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
          class="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-700/50"
        >
          <UButton
            v-if="canViewAdapted"
            :color="viewingAdapted ? 'neutral' : 'primary'"
            :variant="viewingAdapted ? 'outline' : 'solid'"
            :icon="viewingAdapted ? 'i-lucide-undo-2' : 'i-lucide-eye'"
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
      class="flex items-start gap-1.5 text-xs text-zinc-500 dark:text-zinc-400"
    >
      <UIcon
        name="i-lucide-map-pin"
        class="mt-0.5 h-3.5 w-3.5 shrink-0"
      />
      {{ homeRegionNote }}
    </p>

    <p
      v-if="!loading && !error && restrictionsNote"
      class="flex items-start gap-1.5 text-xs text-zinc-500 dark:text-zinc-400"
    >
      <UIcon
        name="i-lucide-shield-check"
        class="mt-0.5 h-3.5 w-3.5 shrink-0"
      />
      {{ restrictionsNote }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeAdaptation } from '~/services/recipeApi'
import { allergenLabel } from '~/utils/allergens'
import { adaptationGrades, adaptationNotes, adaptationView } from '~/utils/adaptation'
import { getNutriScoreColorBg } from '~/utils/nutriScore'

const props = withDefaults(defineProps<{
  /** Null while nothing has been asked yet. */
  adaptation?: RecipeAdaptation | null
  loading?: boolean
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

const numberFormat = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }))
const formatNum = (value: number, digits = 2) =>
  new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(value)
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${numberFormat.value.format(Math.abs(value))}`

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

// --- Before and after ---------------------------------------------------

const grades = computed(() => adaptationGrades(props.adaptation))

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

const tiles = computed(() => {
  const out: Array<
    | { key: string, kind: 'grade', label: string, before: string, after: string }
    | { key: string, kind: 'value', label: string, before: string, after: string, change: string }
  > = []
  const { before, after } = grades.value
  if (before && after) {
    out.push({ key: 'grade', kind: 'grade', label: ta('metricNutriScore'), before, after })
  }
  const m = metric.value
  if (m && isNumber(m.before) && isNumber(m.after)) {
    const unit = metricUnit.value ? ` ${metricUnit.value}` : ''
    const per = ta('perServing')
    const change = isNumber(m.change) ? m.change : m.after - m.before
    out.push({
      key: 'metric',
      kind: 'value',
      label: metricLabel.value,
      before: `${formatNum(m.before)}${unit} ${per}`,
      after: `${formatNum(m.after)}${unit} ${per}`,
      change: change === 0 ? '' : signed(change)
    })
  }
  return out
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

const nutrientRows = computed(() => {
  const before = props.adaptation?.nutrients_per_serving?.before
  const after = props.adaptation?.nutrients_per_serving?.after
  if (!before || !after) return []
  const rows: Array<{ key: string, label: string, before: string, after: string, tone: 'good' | 'bad' | 'same' }> = []
  for (const spec of NUTRIENT_ROWS) {
    const b = before[spec.key]
    const a = after[spec.key]
    if (!isNumber(b) || !isNumber(a)) continue
    const delta = Number((a - b).toFixed(spec.digits + 1))
    const better = MORE_IS_BETTER.has(spec.key) ? delta > 0 : delta < 0
    rows.push({
      key: spec.key,
      label: ta(`nutrients.${spec.label}`),
      before: formatNum(b, spec.digits),
      after: `${formatNum(a, spec.digits)} ${spec.unit}`,
      tone: delta === 0 ? 'same' : better ? 'good' : 'bad'
    })
  }
  return rows
})

// --- What changes ---------------------------------------------------------

const titleChanged = computed(() => {
  const next = props.adaptation?.adapted?.title
  const prev = props.adaptation?.original?.title
  return Boolean(next && prev && next !== prev)
})

const changedLineSet = computed(() => new Set(props.adaptation?.adapted?.changed_positions ?? []))
const changedStepSet = computed(() => new Set(props.adaptation?.adapted?.changed_steps ?? []))

// The backend's own from/to pairs when it sends them, else the changed lines.
// A time swap (dried to tinned) can have neither, and then there is no list.
const swapChips = computed(() => {
  const pairs = (props.adaptation?.benefit?.swap ?? [])
    .map(pair => ({ from: String(pair?.from || ''), to: String(pair?.to || '') }))
    .filter(pair => pair.to)
  if (pairs.length) return pairs
  return (props.adaptation?.adapted?.changed_positions ?? [])
    .map(index => ({
      from: props.adaptation?.original?.lines?.[index] ?? '',
      to: props.adaptation?.adapted?.lines?.[index] ?? ''
    }))
    .filter(pair => pair.to && pair.from !== pair.to)
})

const changedSteps = computed(() =>
  (props.adaptation?.adapted?.changed_steps ?? [])
    .map(index => ({ index, text: props.adaptation?.adapted?.steps?.[index] ?? '' }))
    .filter(row => row.text)
)

const notes = computed(() => (props.adaptation ? adaptationNotes(props.adaptation) : []))

const badges = computed(() => {
  const out: Array<{ key: string, label: string, icon?: string, tone?: 'good' }> = []
  const a = props.adaptation
  if (!a) return out
  const oneGoal = a.benefit?.one_goal
  if (oneGoal === 'nutrition' || oneGoal === 'sustainability') {
    out.push({ key: 'one-goal', label: ta(oneGoal === 'nutrition' ? 'oneGoalNutrition' : 'oneGoalSustainability'), icon: 'i-lucide-target' })
  }
  if (a.cost_check === 'same' || a.cost_check === 'lower') {
    out.push({ key: 'cost', label: ta(`costCheck.${a.cost_check}`), icon: 'i-lucide-coins', tone: 'good' })
  } else if (a.cost_check === 'changed' || a.cost_check === 'unknown') {
    out.push({ key: 'cost', label: ta(`costCheck.${a.cost_check}`), icon: 'i-lucide-coins' })
  }
  const flags = a.provenance?.flags
  if (flags?.indicative) out.push({ key: 'f-ind', label: ta('flagIndicative') })
  if (flags?.unreviewed) out.push({ key: 'f-unr', label: ta('flagUnreviewed') })
  if (flags?.start_only) out.push({ key: 'f-start', label: ta('flagStartOnly') })
  if (flags?.changes_dish_identity) out.push({ key: 'f-dish', label: ta('flagChangesDish') })
  return out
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
