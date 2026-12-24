<template>
  <!-- One ingredient: what it is, what stands out about it, and the one edit it can carry. -->
  <li class="py-3">
    <p
      :class="['text-sm font-semibold', edit?.op === 'remove' ? 'text-zinc-400 line-through dark:text-zinc-500' : 'text-zinc-900 dark:text-white']"
      translate="yes"
    >
      {{ line.food }}
    </p>
    <p
      class="text-xs text-zinc-500 dark:text-zinc-400"
      translate="yes"
    >
      {{ line.text }}
    </p>
    <p
      v-if="tags.length"
      class="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400"
    >
      {{ tags.join(' · ') }}
    </p>

    <p
      v-if="editText"
      class="mt-1 text-sm font-medium text-brandg-700 dark:text-brandg-300"
    >
      {{ editText }}
    </p>

    <div
      v-if="line.swappable"
      class="mt-1 flex flex-wrap items-center gap-x-4"
    >
      <button
        ref="swapButton"
        type="button"
        :class="actionClass"
        :aria-expanded="open === 'swap'"
        :aria-label="`${ts('swap')}: ${line.food}`"
        @click="emit('open', open === 'swap' ? null : 'swap')"
      >
        {{ ts('swap') }}
      </button>
      <button
        v-if="line.weight_g > 0"
        type="button"
        :class="actionClass"
        :aria-expanded="open === 'grams'"
        :aria-label="`${ts('amount')}: ${line.food}`"
        @click="emit('open', open === 'grams' ? null : 'grams')"
      >
        {{ ts('amount') }}
      </button>
      <button
        v-if="edit?.op !== 'remove'"
        type="button"
        :class="actionClass"
        :aria-label="`${ts('remove')}: ${line.food}`"
        @click="remove"
      >
        {{ ts('remove') }}
      </button>
      <button
        v-if="edit"
        type="button"
        :class="actionClass"
        :aria-label="`${ts('undo')}: ${line.food}`"
        @click="undo"
      >
        {{ ts('undo') }}
      </button>
    </div>

    <RecipeFoodSearch
      v-if="open === 'swap'"
      :simulation="simulation"
      :position="line.position"
      :food="line.food"
      @pick="swap($event.candidate_id, $event.name)"
      @close="closeSearch"
    />

    <label
      v-if="open === 'grams'"
      class="mt-2 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300"
    >
      {{ ts('grams') }}
      <input
        ref="gramsInput"
        type="number"
        min="0"
        step="5"
        inputmode="decimal"
        :value="edit?.op === 'grams' ? edit.weight_g : line.weight_g"
        class="w-28 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-base tabular-nums text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brandg-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white sm:text-sm"
        @input="onGrams"
      >
    </label>

    <p
      v-if="line.suggestion && !edit"
      class="mt-1 text-xs text-zinc-500 dark:text-zinc-400"
    >
      {{ ts('oilTip') }}
      <button
        type="button"
        class="ml-1 font-medium text-brandg-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 dark:text-brandg-300"
        @click="swap(line.suggestion.candidate_id, line.suggestion.name)"
      >
        {{ ts('useIt') }}
      </button>
    </p>
  </li>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import RecipeFoodSearch from '~/components/recipes/simulate/SimulateFoodSearch.vue'
import type { RecipeSimulation } from '~/composables/useRecipeSimulation'
import type { RecipeSimulationLine } from '~/services/recipeApi'

const props = defineProps<{
  simulation: RecipeSimulation
  line: RecipeSimulationLine
  /** Which of this line's editors is open. */
  open: 'swap' | 'grams' | null
}>()

const emit = defineEmits<{ open: [editor: 'swap' | 'grams' | null] }>()

const { t, locale } = useI18n()
const ts = (key: string, params: Record<string, unknown> = {}) => t(`recipeWrangler.detail.simulate.${key}`, params)

const actionClass = 'min-h-8 pointer-coarse:min-h-11 text-xs font-medium text-brandg-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 dark:text-brandg-300'

const HEALTH_TAGS: Record<string, string> = {
  'biggest source of saturated fat': 'saturatedFat',
  'biggest source of salt': 'salt',
  'biggest source of sugar': 'sugar',
  'biggest source of energy': 'energy'
}

const tags = computed(() => {
  const out: string[] = []
  if (props.line.is_main) out.push(ts('tagMain'))
  if (props.line.worst_for_health) out.push(ts(`tagHealth.${HEALTH_TAGS[props.line.health_reason ?? ''] ?? 'other'}`))
  if (props.line.worst_for_environment) out.push(ts('tagFootprint'))
  return out
})

const edit = computed(() => props.simulation.edits[props.line.position])

const grams = (value: number) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(value)

const editText = computed(() => {
  const current = edit.value
  if (!current) return ''
  if (current.op === 'remove') return ts('removed')
  if (current.op === 'grams') return ts('gramsInstead', { after: grams(current.weight_g ?? 0), before: grams(props.line.weight_g) })
  return ts('swapped', { name: current.name ?? '', weight: grams(props.line.weight_g) })
})

const swapButton = ref<HTMLButtonElement | null>(null)
const gramsInput = ref<HTMLInputElement | null>(null)

watch(() => props.open, async (editor) => {
  if (editor !== 'grams') return
  await nextTick()
  gramsInput.value?.focus()
})

const closeSearch = async () => {
  emit('open', null)
  await nextTick()
  swapButton.value?.focus()
}

const swap = (candidateId: string, name: string) => {
  props.simulation.setEdit({ position: props.line.position, op: 'swap', candidate_id: candidateId, name })
  void closeSearch()
}

const remove = () => {
  emit('open', null)
  props.simulation.setEdit({ position: props.line.position, op: 'remove' })
}

const undo = () => {
  emit('open', null)
  props.simulation.undo(props.line.position)
}

// An empty or negative field is someone still typing, not an amount.
const onGrams = (event: Event) => {
  const value = (event.target as HTMLInputElement).valueAsNumber
  if (!Number.isFinite(value) || value < 0) return
  if (value === props.line.weight_g) props.simulation.undo(props.line.position)
  else props.simulation.setEdit({ position: props.line.position, op: 'grams', weight_g: value })
}
</script>
