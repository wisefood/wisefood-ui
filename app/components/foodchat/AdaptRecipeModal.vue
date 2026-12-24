<template>
  <!--
    RecipeWrangler's adapt assistant, without leaving FoodChat.

    A bottom sheet on a phone and a centred dialog anywhere wider, so Escape,
    the scroll lock and the swipe to dismiss come from the primitive rather
    than a keydown listener on the document. The parent mounts this with
    `v-if` and waits for `close`, which is sent once the shell has animated
    out rather than the instant it was asked to.
  -->
  <DefineBody>
    <div class="space-y-4">
      <!-- Goal, budget and time -->
      <RecipesAdaptationControls
        v-model:goals="goals"
        v-model:cost="cost"
        v-model:time="time"
        :restrictions="restrictions ?? undefined"
        flows-anchor="foodchat-adapt-modes"
      />

      <!-- Result, loading, "still working" and a failed request -->
      <RecipesAdaptationResult
        :adaptation="result"
        :loading="loading || !started"
        :pending="pending"
        :error="error"
        :region="region"
        @retry="retry"
      >
        <template
          v-if="canSaveAdaptation(result) && householdStore.currentMember?.id"
          #actions
        >
          <div class="flex justify-end">
            <span
              v-if="savedResult === result"
              class="inline-flex items-center gap-1 text-[0.6875rem] text-emerald-600 dark:text-emerald-400"
            >
              <UIcon
                name="i-lucide-check"
                class="w-3 h-3"
              />
              {{ t('foodChatHome.adaptModal.saved') }}
            </span>
            <button
              v-else
              data-flows="foodchat-adapt-save"
              class="inline-flex items-center gap-1 px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:px-4 text-[0.6875rem] pointer-coarse:text-xs rounded-full font-medium transition-colors
                     bg-brandp-500 text-white hover:bg-brandp-600
                     disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-500"
              :disabled="saving || !result"
              @click="result && save(result)"
            >
              <UIcon
                v-if="saving"
                name="i-lucide-loader-2"
                class="w-3 h-3 animate-spin"
              />
              {{ t('foodChatHome.adaptModal.save') }}
            </button>
          </div>
        </template>
      </RecipesAdaptationResult>
      <p
        v-if="saveError"
        class="text-[0.6875rem] text-red-500 dark:text-red-400"
      >
        {{ saveError }}
      </p>
      <p
        v-if="savedResult && savedResult === result"
        class="text-[0.6875rem] font-light text-gray-400 dark:text-zinc-500 leading-snug"
      >
        {{ t('foodChatHome.adaptModal.savedHint') }}
      </p>
    </div>
  </DefineBody>

  <DefineFooter>
    <!-- The full recipe opens beside the chat on a desktop and in place on a
         phone, where a second tab is a place the plan cannot be seen from. -->
    <NuxtLink
      :to="`/recipe-wrangler/${recipeId}`"
      :target="linkTarget"
      class="inline-flex items-center gap-1 min-h-11 text-[0.6875rem] pointer-coarse:text-xs text-gray-400 dark:text-zinc-500 hover:text-brandp-500 dark:hover:text-brandp-400 hover:underline transition-colors"
    >
      {{ t('foodChatHome.adaptModal.openFull') }}
      <UIcon
        name="i-lucide-arrow-up-right"
        class="w-3 h-3"
      />
    </NuxtLink>
    <button
      class="min-h-11 px-3 text-[0.6875rem] pointer-coarse:text-xs text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200 transition-colors"
      @click="open = false"
    >
      {{ t('foodChatHome.adaptModal.close') }}
    </button>
  </DefineFooter>

  <UDrawer
    v-if="isPhone"
    v-model:open="open"
    :title="t('foodChatHome.adaptModal.title')"
    :description="recipe?.title || '…'"
    :ui="{
      content: 'max-h-[88dvh]',
      container: 'min-h-0 overflow-hidden gap-3 pb-[max(0.5rem,var(--wf-safe-bottom))]',
      body: 'min-h-0 overflow-y-auto -mx-4 px-4',
      footer: 'shrink-0 flex-row items-center justify-between gap-3 pt-1 border-t border-gray-100 dark:border-zinc-800'
    }"
    @animation-end="onDrawerAnimationEnd"
  >
    <template #body>
      <ReuseBody />
    </template>
    <template #footer>
      <ReuseFooter />
    </template>
  </UDrawer>

  <UModal
    v-else
    v-model:open="open"
    :title="t('foodChatHome.adaptModal.title')"
    :description="recipe?.title || '…'"
    :ui="{
      content: 'max-w-xl',
      footer: 'justify-between py-1.5'
    }"
    @after:leave="finishClose"
  >
    <template #body>
      <ReuseBody />
    </template>
    <template #footer>
      <ReuseFooter />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createReusableTemplate } from '@vueuse/core'
import recipeApi, { resolveRecipeRegion, type Recipe, type RecipeAdaptation } from '~/services/recipeApi'
import memberAdaptedRecipesApi from '~/services/memberAdaptedRecipesApi'
import { useRecipeAdaptation } from '~/composables/useRecipeAdaptation'
import { adaptedRecipeTitle, buildAdaptedRecipePayload, canSaveAdaptation, defaultAdaptationGoals } from '~/utils/adaptation'
import { getNutriScoreGrade } from '~/utils/nutriScore'
import { useHouseholdStore } from '~/stores/household'

const props = defineProps<{ recipeId: string }>()
const emit = defineEmits<{ close: [], saved: [] }>()

const { t } = useI18n()
const householdStore = useHouseholdStore()
const { isPhone, isCoarsePointer } = useViewport()

const [DefineBody, ReuseBody] = createReusableTemplate()
const [DefineFooter, ReuseFooter] = createReusableTemplate()

const linkTarget = computed(() => isCoarsePointer.value ? undefined : '_blank')

/**
 * Open from the moment it is mounted; the parent decides WHEN it exists.
 *
 * Closing is a hand-off: the primitive animates out first, then `close` tells
 * the parent to unmount this. The timer covers a browser that never fires
 * the end event.
 */
const open = ref(true)
let closed = false
let closeTimer: ReturnType<typeof setTimeout> | null = null

watch(open, (isOpen) => {
  if (isOpen || closed) return
  closeTimer = setTimeout(finishClose, 450)
})

function finishClose() {
  if (closed) return
  closed = true
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = null
  emit('close')
}

function onDrawerAnimationEnd(isOpen: boolean) {
  if (!isOpen) finishClose()
}

onBeforeUnmount(() => {
  if (closeTimer) clearTimeout(closeTimer)
})

const recipe = ref<Recipe | null>(null)
const saving = ref(false)
const savedResult = ref<RecipeAdaptation | null>(null)
const saveError = ref<string | null>(null)

const region = computed(() => resolveRecipeRegion(householdStore.currentHousehold?.region))

// The same asking, caching and cancelling as the recipe page's panel.
const {
  goals, cost, time, restrictions, result, loading, pending, error, started, start, retry
} = useRecipeAdaptation({
  recipeId: () => props.recipeId,
  region: () => region.value
})

watch([goals, cost, time], () => {
  saveError.value = null
})

onMounted(async () => {
  // The recipe is the title and picture of the saved record, and its Nutri-Score
  // decides which goals to open with. A failure to load it must not hide the
  // suggestion, so the goals then fall back to those for an unknown grade.
  try {
    recipe.value = await recipeApi.getRecipe(props.recipeId, { region: region.value })
  } catch {
    recipe.value = null
  }
  const grade = getNutriScoreGrade(
    recipe.value?.nutri_score_label ?? recipe.value?.nutri_score_raw ?? recipe.value?.nutri_score
  )
  await start(defaultAdaptationGoals(grade))
})

// Same payload as the RecipeWrangler detail page, so both entry points
// produce identical adapted-version records.
async function save(adaptation: RecipeAdaptation) {
  const memberId = householdStore.currentMember?.id
  if (!memberId || saving.value) return
  saveError.value = null
  saving.value = true
  try {
    const baseTitle = recipe.value?.title || adaptation.original?.title || ''
    await memberAdaptedRecipesApi.saveAdaptedRecipe(
      memberId,
      props.recipeId,
      adaptedRecipeTitle(adaptation, baseTitle, t('recipeWrangler.detail.adaptation.adaptedSuffix')),
      buildAdaptedRecipePayload(adaptation, {
        region: region.value,
        base: { title: baseTitle, image_url: recipe.value?.image_url, nutri_score_label: null }
      })
    )
    savedResult.value = adaptation
    emit('saved')
  } catch (err: unknown) {
    saveError.value = (err as { message?: string })?.message || t('foodChatHome.adaptModal.error')
  } finally {
    saving.value = false
  }
}
</script>
