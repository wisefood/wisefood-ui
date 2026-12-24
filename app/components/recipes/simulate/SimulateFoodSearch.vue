<template>
  <!-- The foods a line can become: a search box with its list, inline under the line. -->
  <div class="mt-2">
    <input
      ref="input"
      v-model="query"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      aria-expanded="true"
      :aria-controls="listId"
      :aria-activedescendant="active >= 0 ? `${listId}-${active}` : undefined"
      :aria-label="ts('searchLabel', { food })"
      :placeholder="ts('searchPlaceholder')"
      class="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brandg-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white sm:text-sm"
      @keydown="onKeydown"
    >
    <p
      v-if="error"
      class="mt-2 text-sm text-zinc-700 dark:text-zinc-200"
      role="alert"
    >
      {{ error }}
    </p>
    <p
      v-else-if="loading && !foods.length"
      class="mt-2 text-sm text-zinc-500 dark:text-zinc-400"
      role="status"
    >
      {{ ts('searching') }}
    </p>
    <p
      v-else-if="!loading && !foods.length"
      class="mt-2 text-sm text-zinc-500 dark:text-zinc-400"
      role="status"
    >
      {{ ts('noFoods') }}
    </p>
    <ul
      v-show="foods.length"
      :id="listId"
      role="listbox"
      :aria-label="ts('searchLabel', { food })"
      :aria-busy="loading"
      class="mt-1 max-h-56 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-700"
    >
      <li
        v-for="(option, index) in foods"
        :id="`${listId}-${index}`"
        :key="option.candidate_id"
        role="option"
        :aria-selected="index === active"
        :class="[
          'flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm text-zinc-800 dark:text-zinc-100',
          index === active ? 'bg-zinc-100 dark:bg-zinc-800' : ''
        ]"
        @mousemove="active = index"
        @mousedown.prevent
        @click="emit('pick', option)"
      >
        <span translate="yes">{{ option.name }}</span>
        <span
          v-if="option.suggested"
          class="shrink-0 text-xs text-zinc-500 dark:text-zinc-400"
        >{{ ts(option.suggested) }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RecipeSimulation } from '~/composables/useRecipeSimulation'
import type { RecipeSimulationFood } from '~/services/recipeApi'

const props = defineProps<{
  simulation: RecipeSimulation
  position: number
  /** The food being replaced. */
  food: string
}>()

const emit = defineEmits<{ pick: [food: RecipeSimulationFood], close: [] }>()

const { t } = useI18n()
const ts = (key: string, params: Record<string, unknown> = {}) => t(`recipeWrangler.detail.simulate.${key}`, params)

const listId = useId()
const input = ref<HTMLInputElement | null>(null)
const query = ref('')
const foods = shallowRef<RecipeSimulationFood[]>([])
const active = ref(-1)
const loading = ref(true)
const error = ref('')

let controller: AbortController | null = null
let timer: ReturnType<typeof setTimeout> | null = null

const search = async () => {
  controller?.abort()
  const mine = new AbortController()
  controller = mine
  loading.value = true
  error.value = ''
  try {
    const answer = await props.simulation.searchFoods(props.position, query.value.trim(), mine.signal)
    if (mine.signal.aborted) return
    foods.value = answer.foods ?? []
    active.value = -1
  } catch (err) {
    if (mine.signal.aborted) return
    foods.value = []
    error.value = props.simulation.describe(err).message
  }
  loading.value = false
}

watch(query, () => {
  if (timer) clearTimeout(timer)
  loading.value = true
  active.value = -1
  timer = setTimeout(search, 250)
})

const move = async (next: number) => {
  active.value = next
  await nextTick()
  document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
}

const onKeydown = (event: KeyboardEvent) => {
  const count = foods.value.length
  if (event.key === 'ArrowDown' && count) {
    void move((active.value + 1) % count)
  } else if (event.key === 'ArrowUp' && count) {
    void move(active.value <= 0 ? count - 1 : active.value - 1)
  } else if (event.key === 'Enter') {
    const chosen = foods.value[active.value]
    if (chosen) emit('pick', chosen)
  } else if (event.key === 'Escape') {
    emit('close')
  } else {
    return
  }
  event.preventDefault()
  // Escape closes the list, not the dialog around it.
  event.stopPropagation()
}

onMounted(() => {
  input.value?.focus()
  void search()
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
  controller?.abort()
})
</script>
