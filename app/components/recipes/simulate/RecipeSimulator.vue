<template>
  <!--
    "Try your own swaps": the member edits ingredients on the left and reads
    what that does on the right (below, on a phone). Nothing is saved.
  -->
  <div class="p-6 sm:p-7 bg-white dark:bg-zinc-900 max-h-[calc(100dvh-2rem)] overflow-y-auto">
    <div class="mb-5 flex items-start justify-between gap-3">
      <div>
        <h3 class="text-2xl font-claude text-zinc-900 dark:text-white">
          {{ ts('title') }}
        </h3>
        <p class="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          {{ ts('subtitle') }}
        </p>
      </div>
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-x"
        :aria-label="ts('close')"
        @click="emit('close')"
      />
    </div>

    <div
      v-if="simulation.loading"
      class="space-y-4"
      role="status"
    >
      <p class="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <UIcon
          name="i-lucide-loader-2"
          class="h-4 w-4 animate-spin text-brandg-600 dark:text-brandg-400"
        />
        {{ ts('loading') }}
      </p>
      <div class="space-y-3">
        <USkeleton class="h-10 w-full rounded" />
        <USkeleton class="h-10 w-full rounded" />
        <USkeleton class="h-10 w-full rounded" />
      </div>
    </div>

    <div
      v-else-if="simulation.loadError"
      class="space-y-3"
      role="alert"
    >
      <p class="text-sm text-zinc-700 dark:text-zinc-200">
        {{ simulation.loadError.message }}
      </p>
      <UButton
        v-if="simulation.loadError.retryable"
        color="neutral"
        variant="outline"
        @click="simulation.load()"
      >
        {{ ta('retry') }}
      </UButton>
    </div>

    <template v-else-if="simulation.data">
      <div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section>
          <div class="flex items-center justify-between gap-3 border-b border-zinc-200 pb-1 dark:border-zinc-700">
            <h4 class="font-claude text-base font-semibold text-zinc-900 dark:text-white">
              {{ ta('fullIngredients') }}
            </h4>
            <button
              type="button"
              :disabled="!simulation.hasEdits"
              class="min-h-8 pointer-coarse:min-h-11 text-xs font-medium text-brandg-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 disabled:text-zinc-400 disabled:no-underline dark:text-brandg-300 dark:disabled:text-zinc-600"
              @click="resetAll"
            >
              {{ ts('reset') }}
            </button>
          </div>
          <ul class="divide-y divide-zinc-100 dark:divide-zinc-800">
            <RecipeSimulateLine
              v-for="line in simulation.data.ingredients"
              :key="line.position"
              :simulation="simulation"
              :line="line"
              :open="editor?.position === line.position ? editor.kind : null"
              @open="setEditor(line.position, $event)"
            />
          </ul>
        </section>

        <RecipeSimulateNumbers
          :simulation="simulation"
          class="md:sticky md:top-0 md:self-start"
        />
      </div>

      <!-- The whole recipe with the edits written in -->
      <div class="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-700">
        <button
          type="button"
          :aria-expanded="simulation.showRecipe"
          class="flex items-center gap-1.5 text-sm font-medium text-zinc-700 hover:text-brandg-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brandg-500 dark:text-zinc-200 dark:hover:text-brandg-300"
          @click="simulation.toggleRecipe()"
        >
          <UIcon
            name="i-lucide-chevron-right"
            :class="['h-4 w-4 transition-transform', simulation.showRecipe ? 'rotate-90' : '']"
          />
          {{ ts('showFull') }}
        </button>

        <div
          v-if="simulation.showRecipe"
          class="mt-3 space-y-4"
        >
          <p
            v-if="simulation.recipeLoading"
            class="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300"
            role="status"
          >
            <UIcon
              name="i-lucide-loader-2"
              class="h-4 w-4 animate-spin text-brandg-600 dark:text-brandg-400"
            />
            {{ ts('loading') }}
          </p>
          <div
            v-else-if="simulation.recipeError"
            class="space-y-2"
            role="alert"
          >
            <p class="text-sm text-zinc-700 dark:text-zinc-200">
              {{ simulation.recipeError.message }}
            </p>
            <UButton
              v-if="simulation.recipeError.retryable"
              color="neutral"
              variant="outline"
              @click="simulation.writeRecipe()"
            >
              {{ ta('retry') }}
            </UButton>
          </div>
          <template v-else-if="simulation.recipe">
            <h4
              class="font-claude text-base font-semibold text-zinc-900 dark:text-white"
              translate="yes"
            >
              {{ simulation.recipe.title }}
            </h4>
            <div>
              <p class="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">
                {{ ta('fullIngredients') }}
              </p>
              <ul class="space-y-0.5">
                <li
                  v-for="(line, index) in simulation.recipe.ingredients"
                  :key="`l-${index}`"
                  :class="['text-sm', changed.has(index) ? 'font-medium text-brandg-700 dark:text-brandg-300' : 'text-zinc-600 dark:text-zinc-300']"
                >
                  <span translate="yes">{{ line }}</span>
                  <small
                    v-if="changed.has(index)"
                    class="ml-2 text-xs"
                  >{{ ts('changed') }}</small>
                </li>
              </ul>
            </div>
            <div v-if="simulation.recipe.steps.length">
              <p class="mb-1 text-sm font-semibold text-zinc-900 dark:text-white">
                {{ ta('fullSteps') }}
              </p>
              <p
                v-if="originalSteps"
                class="mb-2 text-xs text-zinc-500 dark:text-zinc-400"
              >
                {{ ts('originalSteps') }}
              </p>
              <ol class="space-y-1">
                <li
                  v-for="(step, index) in simulation.recipe.steps"
                  :key="`s-${index}`"
                  class="text-sm text-zinc-600 dark:text-zinc-300"
                >
                  <span class="mr-1 font-semibold">{{ index + 1 }}.</span><span translate="yes">{{ step }}</span>
                </li>
              </ol>
            </div>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RecipeSimulateLine from '~/components/recipes/simulate/SimulateLine.vue'
import RecipeSimulateNumbers from '~/components/recipes/simulate/SimulateNumbers.vue'
import type { RecipeSimulation } from '~/composables/useRecipeSimulation'

const props = defineProps<{ simulation: RecipeSimulation }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const ts = (key: string) => t(`recipeWrangler.detail.simulate.${key}`)
const ta = (key: string) => t(`recipeWrangler.detail.adaptation.${key}`)

// One editor open at a time.
const editor = ref<{ position: number, kind: 'swap' | 'grams' } | null>(null)

const setEditor = (position: number, kind: 'swap' | 'grams' | null) => {
  editor.value = kind ? { position, kind } : null
}

const resetAll = () => {
  editor.value = null
  props.simulation.reset()
}

const changed = computed(() => new Set(props.simulation.recipe?.changed_lines ?? []))

const originalSteps = computed(() =>
  props.simulation.recipe?.steps_rewritten === false
  && Object.values(props.simulation.edits).some(edit => edit.op !== 'grams')
)
</script>
