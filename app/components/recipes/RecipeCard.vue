<template>
  <NuxtLink
    :to="effectiveRecipeId ? `/recipe-wrangler/${encodeURIComponent(effectiveRecipeId)}` : '/recipe-wrangler'"
    class="recipe-card group relative overflow-hidden rounded-xl bg-white dark:bg-gray-800 shadow-md pointer-fine:hover:shadow-xl transition-all duration-300 pointer-fine:hover:-translate-y-1 cursor-pointer block"
  >
    <!-- Image Container -->
    <div class="relative aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-gray-700">
      <img
        v-if="recipeImageUrl"
        :src="recipeImageUrl"
        :alt="recipe.title"
        class="w-full h-full object-cover transition-transform duration-300 pointer-fine:group-hover:scale-105"
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="handleImageError"
      />
      <div
        v-else
        class="w-full h-full flex items-center justify-center bg-gradient-to-br from-brandg-50 to-brandg-100 dark:from-brandg-900/20 dark:to-brandg-800/20"
      >
        <UIcon
          name="i-lucide-utensils"
          class="w-16 h-16 text-brandg-300 dark:text-brandg-700"
        />
      </div>

      <!-- Compare Checkbox -->
      <button
        class="absolute top-3 left-3 w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm shadow-lg pointer-fine:hover:scale-110 transition-all duration-200 z-10 flex items-center justify-center"
        :data-flows="flowsAnchor ? 'recipes-card-compare' : undefined"
        @click="toggleCompare"
        :aria-label="isInCompare ? t('recipeWrangler.recipe.removeFromComparison') : t('recipeWrangler.recipe.addToComparison')"
      >
        <UIcon
          :name="isInCompare ? 'i-lucide-check-square' : 'i-lucide-square'"
          :class="[
            'w-5 h-5 transition-colors duration-200',
            isInCompare
              ? 'text-brandg-600 dark:text-brandg-400'
              : 'text-gray-600 dark:text-gray-300'
          ]"
        />
      </button>

      <!-- Favorite Button -->
      <button
        class="absolute top-3 right-3 w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm shadow-lg pointer-fine:hover:scale-110 transition-all duration-200 z-10 flex items-center justify-center"
        :data-flows="flowsAnchor ? 'recipes-card-favorite' : undefined"
        @click="toggleFavorite"
        :aria-label="isFavorite ? t('recipeWrangler.recipe.removeFromFavorites') : t('recipeWrangler.recipe.addToFavorites')"
      >
        <FavoriteHeart
          :active="isFavorite"
          :class="[
            'w-5 h-5 transition-colors duration-200',
            isFavorite
              ? 'text-red-500'
              : 'text-gray-600 dark:text-gray-300'
          ]"
        />
      </button>

      <!-- Duration Badge -->
      <div
        v-if="recipe.duration"
        class="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm shadow-md flex items-center gap-1.5"
      >
        <UIcon name="i-lucide-clock" class="w-4 h-4 text-brandg-600 dark:text-brandg-400" />
        <span class="text-sm font-medium text-gray-700 dark:text-gray-200">
          {{ recipe.duration }} {{ t('recipeWrangler.recipe.minuteShort') }}
        </span>
      </div>

      <!-- Nutri-Score Badge -->
      <div
        v-if="recipe.nutri_score !== undefined && recipe.nutri_score !== null"
        class="absolute bottom-3 right-3 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-lg shadow-lg p-2"
      >
        <div class="flex gap-0.5 items-center">
          <div
            v-for="(grade, idx) in ['A', 'B', 'C', 'D', 'E']"
            :key="grade"
            :class="[
              'flex items-center justify-center font-black text-white transition-all',
              getNutriScoreGrade(recipe.nutri_score) === grade
                ? 'w-7 h-9 text-sm'
                : 'w-5 h-7 text-xs opacity-40',
              idx === 0 ? 'rounded-l-full' : '',
              idx === 4 ? 'rounded-r-full' : '',
              getNutriScoreColorBg(grade)
            ]"
          >
            {{ grade }}
          </div>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="p-4">
      <!-- Title -->
      <h3
        class="text-lg font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 mb-2 group-hover:text-brandg-600 dark:group-hover:text-brandg-400 transition-colors"
      >
        {{ recipe.title }}
      </h3>

      <!-- Metadata -->
      <div class="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
        <div v-if="recipe.serves" class="flex items-center gap-1">
          <UIcon name="i-lucide-users" class="w-4 h-4" />
          <span>{{ recipe.serves }} {{ t('recipeWrangler.recipe.servings', recipe.serves) }}</span>
        </div>
        <!-- Cost band: hidden when the catalog has none, which is most recipes. -->
        <div
          v-if="costLevel"
          class="flex items-center gap-1"
          :title="costLabel"
        >
          <UIcon
            name="i-lucide-coins"
            class="w-4 h-4"
          />
          <span
            :class="['font-semibold tracking-tight', costLevel.textClass]"
            aria-hidden="true"
          >{{ costLevel.symbol }}</span>
          <span class="sr-only">{{ costLabel }}</span>
        </div>
      </div>

      <div v-if="dishTypeChips.length" class="mt-2 flex flex-wrap gap-1.5">
        <span
          v-for="chip in dishTypeChips"
          :key="chip.value"
          class="inline-flex items-center gap-1 rounded-full bg-brandg-50 dark:bg-brandg-900/30 px-2 py-0.5 text-[0.6875rem] font-medium text-brandg-700 dark:text-brandg-300 border border-brandg-100 dark:border-brandg-800"
        >
          <UIcon :name="chip.icon" class="w-3 h-3" />
          {{ chip.label }}
        </span>
      </div>

      <div
        v-if="annotationChips.length"
        class="mt-2 flex flex-wrap gap-1.5"
      >
        <span
          v-for="chip in annotationChips"
          :key="chip.key"
          class="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 text-[0.6875rem] font-medium text-amber-800 dark:text-amber-300 border border-amber-100 dark:border-amber-800/60"
        >
          <span
            v-if="chip.emoji"
            aria-hidden="true"
          >{{ chip.emoji }}</span>
          {{ chip.label }}
        </span>
      </div>

      <div v-if="recipe.source" class="mt-2">
        <span class="inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
          Source: {{ recipe.source }}
        </span>
      </div>

      <!-- View Recipe Link -->
      <div class="mt-4 flex items-center text-sm font-medium text-brandg-600 dark:text-brandg-400 group-hover:gap-2 gap-1 transition-all">
        <span>{{ t('recipeWrangler.recipe.viewRecipe') }}</span>
        <UIcon
          name="i-lucide-arrow-right"
          class="w-4 h-4 transition-transform group-hover:translate-x-1"
        />
      </div>
    </div>

    <!-- Hover Overlay -->
    <div
      class="absolute inset-0 bg-gradient-to-t from-brandg-600/10 to-transparent opacity-0 pointer-fine:group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
    />
  </NuxtLink>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRecipeStore } from '~/stores/recipe'
import type { RecipeSearchResult } from '~/services/recipeApi'
import { getCostLevel } from '~/utils/costCategory'
import { formatDishTypeLabel, getDishTypeIcon, normalizeDishTypes } from '~/utils/dishTypes'
import { CUISINE_EMOJI, MOOD_EMOJI, humanizeFacet } from '~/utils/facetPresentation'
import { getRecipeWranglerMode } from '~/utils/runtimeConfig'
import { previewUrlFor } from '~/services/imagePreviewApi'

// ============================================================================
// Props & Emits
// ============================================================================
interface Props {
  recipe: RecipeSearchResult
  /** Marks this card's compare and favourite buttons as guided-tour anchors.
      Only one card on a page should set it (a boolean prop is false when
      absent). */
  flowsAnchor?: boolean
}

const props = defineProps<Props>()
const { t } = useI18n()
const toast = useToast()

/**
 * The compare page lays out four columns and no more.
 *
 * The button used to go `disabled` at the cap, which on a phone is
 * indistinguishable from a button that does not work: no hover title, no
 * cursor, nothing. It stays live and says why instead.
 */
const COMPARE_LIMIT = 4

// ============================================================================
// Store
// ============================================================================
const recipeStore = useRecipeStore()
const imageLoadFailed = ref(false)
const previewFailed = ref(false)

// Card images render at a few hundred px but external origins serve 1-2MB
// photos, often slowly. In gateway mode, request a downscaled cached preview
// from wisefood-api; on preview failure fall back to the original URL, and
// only after THAT fails show the placeholder.
const CARD_PREVIEW_WIDTH = 480

const usesPreview = () =>
  !(getRecipeWranglerMode() === 'local' || (import.meta.dev && getRecipeWranglerMode() !== 'rest'))

// ============================================================================
// Computed
// ============================================================================
const effectiveRecipeId = computed(() => props.recipe.recipe_id || props.recipe.id || '')
const normalizedImageUrl = computed(() => {
  const imageUrl = String(props.recipe.image_url || '').trim()
  return imageUrl.startsWith('http://') ? `https://${imageUrl.slice('http://'.length)}` : imageUrl
})
// The preview needs a signed link now (the gateway no longer serves it to
// anyone who asks). Signing is batched across the cards on the page and
// cached; see services/imagePreviewApi.ts. Null while the link is signed.
const previewUrl = ref<string | null>(null)
watch(normalizedImageUrl, async (url) => {
  previewUrl.value = null
  if (!url || !/^https:\/\//.test(url) || !usesPreview()) return
  const preview = await previewUrlFor(url, CARD_PREVIEW_WIDTH)
  if (normalizedImageUrl.value === url) previewUrl.value = preview
}, { immediate: true })
const recipeImageUrl = computed(() => {
  const normalized = normalizedImageUrl.value
  if (!normalized || imageLoadFailed.value) return null
  if (previewFailed.value || !/^https:\/\//.test(normalized) || !usesPreview()) {
    return normalized
  }
  return previewUrl.value
})
const isFavorite = computed(() => effectiveRecipeId.value ? recipeStore.isFavorite(effectiveRecipeId.value) : false)
const isInCompare = computed(() => effectiveRecipeId.value ? recipeStore.isInCompareList(effectiveRecipeId.value) : false)
// `course_types` first, `dish_types` as the fallback.
//
// The search API canonicalizes the two into `course_types` and no longer
// returns `dish_types` at all, so reading only the old name left every card's
// course chip silently empty — the data was there, under a different key.
// Both are read so the card also works against the older response shape.
const dishTypeChips = computed(() =>
  normalizeDishTypes(props.recipe.course_types ?? props.recipe.dish_types).map(value => ({
    value,
    label: formatDishTypeLabel(value),
    icon: getDishTypeIcon(value)
  }))
)

/**
 * Cuisine and mood, as a short emoji strip.
 *
 * Capped at three: the card is a scanning surface, and a recipe annotated with
 * four flavours and six food groups would push the price and score out of view.
 * Cuisine leads because it is the most specific — "Italian" tells you more than
 * "quick" — and the filter panel is where the full set lives.
 */
const annotationChips = computed(() => {
  const chips: Array<{ key: string, emoji: string, label: string }> = []
  for (const value of props.recipe.cuisines ?? []) {
    chips.push({ key: `cuisine:${value}`, emoji: CUISINE_EMOJI[value] ?? '🍽️', label: humanizeFacet(value) })
  }
  for (const value of props.recipe.moods ?? []) {
    chips.push({ key: `mood:${value}`, emoji: MOOD_EMOJI[value] ?? '', label: humanizeFacet(value) })
  }
  return chips.slice(0, 3)
})

/**
 * The catalog's price band, as one to three coins.
 *
 * Null for most recipes until the catalog restore lands, and the card then
 * shows nothing: an "unknown" on nearly every card would say more about the
 * backfill than about the recipe. The glyph is decorative; the words are for
 * the screen reader and the hover.
 */
const costLevel = computed(() => getCostLevel(props.recipe.cost_category))
const costLabel = computed(() => costLevel.value
  ? `${t('recipeWrangler.recipe.cost.label')}: ${t(`recipeWrangler.recipe.cost.levels.${costLevel.value.key}`)}`
  : ''
)

watch(() => effectiveRecipeId.value, () => {
  imageLoadFailed.value = false
  previewFailed.value = false
})

// ============================================================================
// Methods
// ============================================================================
const toggleCompare = (event: Event) => {
  event.preventDefault()
  event.stopPropagation()
  if (!effectiveRecipeId.value) return
  if (!isInCompare.value && recipeStore.compareCount >= COMPARE_LIMIT) {
    toast.add({
      title: t('recipeWrangler.recipe.compareLimit', { count: COMPARE_LIMIT }),
      icon: 'i-lucide-git-compare',
      color: 'neutral'
    })
    return
  }
  recipeStore.toggleCompare(effectiveRecipeId.value)
}

const getNutriScoreColorBg = (grade: string): string => {
  const colors = {
    'A': 'bg-[#038141]',  // Dark green (official Nutri-Score color)
    'B': 'bg-[#85BB2F]',  // Light green
    'C': 'bg-[#FECB02]',  // Yellow
    'D': 'bg-[#EE8100]',  // Orange
    'E': 'bg-[#E63E11]'   // Red
  }
  return colors[grade as keyof typeof colors] || 'bg-gray-400'
}

const toggleFavorite = (event: Event) => {
  event.preventDefault()
  event.stopPropagation()
  if (!effectiveRecipeId.value) return
  recipeStore.toggleFavorite(effectiveRecipeId.value)
}

const handleImageError = (event: Event) => {
  event.preventDefault()
  if (!previewFailed.value && recipeImageUrl.value?.includes('/images/preview?')) {
    // Preview proxy failed — retry once with the original image URL.
    previewFailed.value = true
    return
  }
  imageLoadFailed.value = true
}
</script>

<style scoped>
.recipe-card {
  animation: fadeInUp 0.6s ease-out;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
