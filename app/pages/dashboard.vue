<!-- WiseFood Dashboard - Inspiring & Welcoming -->
<template>
  <div class="min-h-screen bg-gradient-to-br from-earth-1 via-white to-earth-2 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950">

    <!-- Loading State -->
    <div v-if="!authStore.initialized" class="flex items-center justify-center py-20">
      <div class="text-center">
        <UIcon name="i-lucide-loader-2" class="h-12 w-12 animate-spin mx-auto mb-4 text-brandg" />
        <p class="text-gray-600 dark:text-gray-400">
          {{ t('dashboard.loading') }}
        </p>
      </div>
    </div>

    <!-- Not Authenticated State -->
    <div v-else-if="!authStore.isAuthenticated" class="flex items-center justify-center py-20">
      <UCard class="max-w-md">
        <div class="text-center">
          <UIcon name="i-lucide-alert-circle" class="h-12 w-12 text-brand mx-auto mb-4" />
          <h2 class="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            {{ t('dashboard.notAuthenticated') }}
          </h2>
          <p class="text-gray-600 dark:text-gray-400 mb-6">
            {{ t('dashboard.signInPrompt') }}
          </p>
          <UButton @click="navigateTo('/login')">
            {{ t('dashboard.goToLogin') }}
          </UButton>
        </div>
      </UCard>
    </div>

    <!-- Dashboard Content -->
    <main v-else class="container mx-auto px-4 py-8 sm:py-12 max-w-5xl">
      <!-- Hero Section -->
      <div class="mb-12 text-center scroll-fade-in">
        <p class="text-sm uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400 font-light mb-3">
          {{ greeting }}
        </p>
        <h1 class="text-4xl sm:text-5xl lg:text-6xl font-light text-gray-900 dark:text-white tracking-tight mb-4">
          {{ t('dashboard.welcome') }} <span class="font-serif italic text-brand-500 text-5xl sm:text-6xl lg:text-7xl">{{ userGreeting }}</span>
        </h1>
        <p class="text-lg text-gray-600 dark:text-gray-300 font-light max-w-2xl mx-auto">
          {{ encouragement }}
        </p>
      </div>

      <!-- Applications Quick Access -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-12 scroll-fade-in" style="--delay: 0.1s">
        <DashboardAppNavCard
          to="/foodscholar"
          icon="i-lucide-graduation-cap"
          icon-class="text-brand-600 dark:text-brand-400"
          :title="t('dashboard.apps.foodScholar.title')"
          :description="t('dashboard.apps.foodScholar.description')"
          glow-color="#d53355"
          has-about
          :about-label="t('dashboard.about.trigger', { app: t('dashboard.apps.foodScholar.title') })"
          class="bg-gradient-to-br from-brand-50 to-brand-100 dark:from-brand-900/20 dark:to-brand-800/20"
          data-flows="dashboard-app-foodscholar"
          @about="openAbout('foodScholar')"
        />
        <DashboardAppNavCard
          to="/recipe-wrangler"
          icon="i-lucide-chef-hat"
          icon-class="text-brandg-600 dark:text-brandg-400"
          :title="t('dashboard.apps.recipeWrangler.title')"
          :description="t('dashboard.apps.recipeWrangler.description')"
          glow-color="#a6b52b"
          has-about
          :about-label="t('dashboard.about.trigger', { app: t('dashboard.apps.recipeWrangler.title') })"
          class="bg-gradient-to-br from-brandg-50 to-brandg-200 dark:from-brandg-900/20 dark:to-brandg-800/20"
          data-flows="dashboard-app-recipewrangler"
          @about="openAbout('recipeWrangler')"
        />
        <DashboardAppNavCard
          to="/foodchat"
          icon="i-lucide-message-circle"
          icon-class="text-brandp-400 dark:text-brandp-400"
          :title="t('dashboard.apps.foodChat.title')"
          :description="t('dashboard.apps.foodChat.description')"
          glow-color="#a35ece"
          has-about
          :about-label="t('dashboard.about.trigger', { app: t('dashboard.apps.foodChat.title') })"
          class="bg-gradient-to-br from-brandp-50 to-brandp-100 dark:from-brandp-600/20 dark:to-brandp-600/20"
          data-flows="dashboard-app-foodchat"
          @about="openAbout('foodChat')"
        />
      </div>

      <!-- "About this app" modals. Stats are passed only for apps that have a
           real source; FoodChat passes none, so its modal shows no stats block. -->
      <DashboardAppAboutModal
        :open="aboutModalApp === 'foodScholar'"
        :title="t('dashboard.apps.foodScholar.title')"
        :tagline="t('dashboard.apps.foodScholar.description')"
        icon="i-lucide-graduation-cap"
        icon-class="text-brand-600 dark:text-brand-400"
        :description="t('dashboard.about.foodScholar.description')"
        to="/foodscholar"
        :stats="foodScholarStats"
        :footnote="t('dashboard.about.foodScholar.footnote')"
        @update:open="(v: boolean) => { if (!v) aboutModalApp = null }"
      />
      <DashboardAppAboutModal
        :open="aboutModalApp === 'recipeWrangler'"
        :title="t('dashboard.apps.recipeWrangler.title')"
        :tagline="t('dashboard.apps.recipeWrangler.description')"
        icon="i-lucide-chef-hat"
        icon-class="text-brandg-600 dark:text-brandg-400"
        :description="t('dashboard.about.recipeWrangler.description')"
        to="/recipe-wrangler"
        :stats="recipeWranglerStats"
        @update:open="(v: boolean) => { if (!v) aboutModalApp = null }"
      />
      <DashboardAppAboutModal
        :open="aboutModalApp === 'foodChat'"
        :title="t('dashboard.apps.foodChat.title')"
        :tagline="t('dashboard.apps.foodChat.description')"
        icon="i-lucide-message-circle"
        icon-class="text-brandp-400 dark:text-brandp-400"
        :description="t('dashboard.about.foodChat.description')"
        to="/foodchat"
        @update:open="(v: boolean) => { if (!v) aboutModalApp = null }"
      />

      <!-- Today's Spotlight & Meal Schedule -->
      <div class="mb-12 scroll-fade-in grid grid-cols-1 lg:grid-cols-3 gap-6" style="--delay: 0.2s">
        <!-- FoodScholar Insight Card -->
        <div
          data-flows="dashboard-spotlight"
          class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-gray-50 to-gray-100 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-800 border border-gray-200 dark:border-zinc-700 shadow-[0_12px_28px_rgba(15,23,42,0.10)] lg:col-span-1"
        >
          <!-- Content Section -->
          <div class="p-5">
            <div class="flex items-center justify-between mb-2">
              <UBadge color="primary" variant="solid" size="sm">
                {{ t('dashboard.spotlight.badge') }}
              </UBadge>
              <UIcon name="i-lucide-lightbulb" class="w-5 h-5 text-brand-500" />
            </div>
            <h2 class="text-xl font-light text-gray-900 dark:text-white mb-2">
              {{ activeInsightTitle }}
            </h2>
            <div class="relative min-h-28 mb-4 overflow-hidden">
              <Transition name="insight-slide" mode="out-in">
                <div
                  :key="`insight-${activeInsightIndex}`"
                  class="h-full flex flex-col justify-start"
                >
                  <NuxtLink
                    v-if="activeInsightArticleTarget"
                    :to="activeInsightArticleTarget"
                    class="font-claude text-gray-700 dark:text-gray-200 leading-relaxed insight-text-clamp insight-tip-emphasis hover:underline underline-offset-4"
                  >
                    {{ activeInsight.text }}
                  </NuxtLink>
                  <p v-else class="font-claude text-gray-700 dark:text-gray-200 leading-relaxed insight-text-clamp insight-tip-emphasis">
                    {{ activeInsight.text }}
                  </p>
                </div>
              </Transition>
            </div>
            <div class="flex items-center gap-1.5 mb-3">
              <span
                v-for="(_, idx) in insightSlidesForDisplay"
                :key="`insight-dot-${idx}`"
                class="h-1.5 rounded-full transition-all duration-300"
                :class="idx === activeInsightIndex ? 'w-5 bg-brand-500' : 'w-1.5 bg-gray-300 dark:bg-zinc-600'"
              />
            </div>
            <NuxtLink
              to="/foodscholar"
              class="inline-flex items-center text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline pointer-coarse:min-h-11"
            >
              {{ t('dashboard.insights.learnMore') }} →
            </NuxtLink>
          </div>
        </div>

        <!-- Meal Schedule Calendar Card -->
        <div
          data-flows="dashboard-schedule"
          class="relative overflow-hidden rounded-3xl bg-white dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700 shadow-xl p-5 lg:col-span-2"
        >
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
            <div>
              <h2 class="text-xl font-light text-gray-900 dark:text-white">{{ t('dashboard.schedule.title') }}</h2>
            </div>
            <div class="flex items-center gap-2 ml-auto">
              <!-- Only once there is a plan: sharing nothing is not an offer. -->
              <SharePlanButton
                v-if="todayMealPlan?.id"
                :plan-id="todayMealPlan.id"
                :kind="shareKind"
                :member-id="currentMemberId || undefined"
                :title="t('dashboard.schedule.title')"
                size="xs"
                variant="ghost"
              />
              <NuxtLink
                to="/foodchat"
                class="inline-flex items-center text-sm font-medium text-brandp-500 dark:text-brandp-400 hover:underline pointer-coarse:min-h-11"
              >
                {{ todayMealPlan ? t('dashboard.schedule.refineInFoodChat') : t('dashboard.schedule.createInFoodChat') }} →
              </NuxtLink>
            </div>
          </div>

          <!-- Today's meals: one card per meal, in the plan's own order, as many
               across as the day has. A meal is its main and whatever came with
               it: a side is a badged row under the main, with a link of its own,
               rather than a card of its own or a line of grey text.

               The card is one surface. `after:inset-0` on the main dish's link
               stretches it over the whole card, so clicking anywhere opens the
               main; the side links and the member avatars sit above it. -->
          <div class="gap-3" :class="scheduleGridClass">
            <div
              v-for="meal in upcomingMeals"
              :key="meal.id"
              class="group relative h-full flex flex-col gap-2 p-3 rounded-xl border transition-all duration-200"
              :class="[
                meal.isNow ? 'bg-brand-50 dark:bg-brand-900/20 border-brand-200 dark:border-brand-800' : 'border-transparent',
                meal.recipeId
                  ? 'pointer-fine:hover:-translate-y-0.5 pointer-fine:hover:scale-[1.01] pointer-fine:hover:shadow-md pointer-fine:hover:bg-gray-50 dark:pointer-fine:hover:bg-zinc-700/50 focus-within:scale-[1.01] focus-within:ring-2 focus-within:ring-brand-500/40 focus-within:ring-offset-1'
                  : 'cursor-default'
              ]"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <UIcon
                    :name="meal.icon"
                    class="w-5 h-5"
                    :class="meal.isNow ? 'text-brand-500' : 'text-gray-400'"
                  />
                  <!-- The hour comes from where the meal sits in the day, so a
                       snack the member moved before lunch says so. -->
                  <span v-if="meal.time" class="text-xs tabular-nums text-gray-400 dark:text-gray-500">{{ meal.time }}</span>
                </div>
                <UBadge v-if="meal.isNow" color="primary" variant="solid" size="xs">{{ t('dashboard.schedule.now') }}</UBadge>
              </div>
              <div>
                <h3 class="font-semibold text-sm text-gray-900 dark:text-white mb-1">{{ meal.name }}</h3>
                <NuxtLink
                  v-if="meal.recipeId"
                  :to="`/recipe-wrangler/${meal.recipeId}`"
                  class="block focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl"
                >
                  <span class="block text-xs text-gray-600 dark:text-gray-300 line-clamp-2">{{ meal.description }}</span>
                </NuxtLink>
                <p v-else class="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">{{ meal.description }}</p>
              </div>
              <ul v-if="meal.plates.length" class="relative z-10 space-y-1 border-t border-gray-100 dark:border-zinc-700/60 pt-2">
                <li
                  v-for="plate in meal.plates"
                  :key="plate.id"
                  class="flex items-center gap-1.5 text-xs"
                >
                  <span
                    class="shrink-0 inline-flex items-center px-1 py-px text-[0.625rem] font-semibold uppercase tracking-wide rounded"
                    :class="plate.badgeClass"
                  >{{ plate.role }}</span>
                  <NuxtLink
                    v-if="plate.recipeId"
                    :to="`/recipe-wrangler/${plate.recipeId}`"
                    class="min-w-0 truncate text-gray-600 dark:text-gray-300 hover:text-brand-600 dark:hover:text-brand-400 hover:underline"
                  >{{ plate.title }}</NuxtLink>
                  <span v-else class="min-w-0 truncate text-gray-600 dark:text-gray-300">{{ plate.title }}</span>
                </li>
              </ul>
              <div class="relative z-10 flex items-center gap-2 pt-1 mt-auto">
                <div v-if="meal.members.length" class="flex items-center -space-x-0.5">
                  <UTooltip
                    v-for="member in meal.members"
                    :key="`${meal.id}-${member.id}`"
                    :text="member.name"
                  >
                    <ProfileAvatar
                      v-if="getMemberAvatar(member)"
                      :avatar="getMemberAvatarForDisplay(member)"
                      size="xxs"
                      class="ring-1 ring-white dark:ring-zinc-800"
                    />
                    <div
                      v-else
                      class="w-8 h-8 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white text-[0.625rem] font-semibold flex items-center justify-center ring-1 ring-white dark:ring-zinc-800"
                    >
                      {{ memberInitials(member.name) }}
                    </div>
                  </UTooltip>
                </div>
                <span v-else class="text-xs text-gray-500 dark:text-gray-400">
                  {{ t('dashboard.schedule.noMembers') }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="mb-12 scroll-fade-in" style="--delay: 0.3s">
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
          <h2 class="text-2xl font-light text-gray-900 dark:text-white">
            <span class="text-gray-900 dark:text-white">{{ t('dashboard.recipes.recommendedPrefix') }}</span>
            <span class="font-serif italic text-brand-500 dark:text-brand-400 text-3xl">&nbsp;{{ t('dashboard.recipes.recommendedAccent') }}</span>
          </h2>
          <NuxtLink
            to="/recipe-wrangler"
            class="inline-flex items-center ml-auto text-sm font-medium text-brandg-600 dark:text-brandg-400 hover:underline pointer-coarse:min-h-11"
          >
            {{ t('dashboard.recipes.discoverInRecipeWrangler') }} →
          </NuxtLink>
        </div>

        <div v-if="loadingRecommendedRecipes" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            v-for="i in 4"
            :key="`rec-skeleton-${i}`"
            class="rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-3 animate-pulse"
          >
            <div class="flex items-start gap-3">
              <div class="w-16 h-16 rounded-lg bg-gray-200 dark:bg-zinc-700 shrink-0" />
              <div class="min-w-0 flex-1 space-y-2">
                <div class="h-3.5 rounded bg-gray-200 dark:bg-zinc-700 w-5/6" />
                <div class="h-3.5 rounded bg-gray-200 dark:bg-zinc-700 w-2/3" />
                <div class="pt-1 flex items-center gap-2">
                  <div class="h-3 rounded bg-gray-200 dark:bg-zinc-700 w-10" />
                  <div class="h-3 rounded bg-gray-200 dark:bg-zinc-700 w-14" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="recommendedRecipes.length" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <NuxtLink
            v-for="recipe in recommendedRecipes"
            :key="recipe.recipe_id"
            :to="`/recipe-wrangler/${recipe.recipe_id}`"
            class="group rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-3 pointer-fine:hover:shadow-md pointer-fine:hover:-translate-y-0.5 transition-all duration-200"
          >
            <div class="flex items-start gap-3">
              <div class="w-16 h-16 rounded-lg overflow-hidden border border-gray-100 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-700 shrink-0">
                <img
                  v-if="recipe.image_url && !failedRecommendedImages[recipe.recipe_id ?? '']"
                  :src="recipe.image_url"
                  :alt="recipe.title"
                  class="w-full h-full object-cover"
                  loading="lazy"
                  @error="markRecommendedImageFailed(recipe.recipe_id ?? '')"
                >
                <div
                  v-else
                  class="w-full h-full bg-gray-200 dark:bg-zinc-700 flex items-center justify-center"
                >
                  <UIcon name="i-lucide-utensils" class="w-5 h-5 text-gray-500 dark:text-zinc-300" />
                </div>
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-sm font-semibold text-gray-900 dark:text-white line-clamp-2 group-hover:text-brandg-600 dark:group-hover:text-brandg-300 transition-colors">
                  {{ recipe.title }}
                </h3>
                <div class="mt-1 flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                  <span v-if="recipe.duration">{{ recipe.duration }}{{ t('dashboard.recipes.minuteShort') }}</span>
                  <span v-if="recipe.serves">{{ t('dashboard.recipes.serves', { count: recipe.serves }) }}</span>
                </div>
              </div>
            </div>
          </NuxtLink>
        </div>

        <div v-else class="rounded-xl border border-gray-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-800/50 p-4 text-sm text-gray-500 dark:text-gray-400">
          {{ t('dashboard.recipes.noRecommendationsYet') }}
        </div>
      </div>

      <!-- A guest's first time here: the food preferences wizard opens by
           itself, once, with Skip for now in the corner -->
      <GuestPreferencesPrompt />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useHouseholdStore } from '@/stores/household'
import foodscholarApi, { type QaTipsResult } from '~/services/foodscholarApi'
import catalogApi from '~/services/catalogApi'
import recipeApi, { type RecipeSearchResult } from '~/services/recipeApi'
import foodchatApi, { type MealPlan, type MealRecipe, type MemberCurrentPlans, type PlanMeal, type WeeklyMealEntry } from '~/services/foodchatApi'
import { humaniseSlot, mealGridColumns, planMealsBySlot, plateRoleBadgeClass, slotKind } from '~/utils/planMeals'
import type { HouseholdMember } from '~/services/householdsApi'
import { avatarForMember, stringToAvatarConfig, type AvatarConfig } from '~/utils/avatarPresets'
import { buildGuideDetailPath } from '~/utils/guidesCatalog'
import { normalizeAllergens } from '~/utils/allergens'
import { dietTagsForGroups } from '~/utils/dietTags'

const { t, te, locale } = useI18n()

definePageMeta({
  middleware: ['auth', 'profile']
})

useHead({
  title: computed(() => t('dashboard.title'))
})

useSeoMeta({
  description: computed(() => t('dashboard.seoDescription'))
})

const authStore = useAuthStore()
const householdStore = useHouseholdStore()

// --- "About this app" modals ---------------------------------------------
// Which app's about-modal is open (null = none). Stats are fetched lazily and
// shown only when real numbers exist; apps without a stats source show no stats.
type AboutAppKey = 'foodScholar' | 'recipeWrangler' | 'foodChat'
const aboutModalApp = ref<AboutAppKey | null>(null)

interface AppAboutStat { label: string, value: number }
const foodScholarStats = ref<AppAboutStat[]>([])
const recipeWranglerStats = ref<AppAboutStat[]>([])

const openAbout = (app: AboutAppKey) => {
  aboutModalApp.value = app
}

// FoodScholar corpus counts from the catalog stats aggregator (one call, per
// entity, already degrades gracefully with a -1 sentinel). We surface the
// content types that back the assistant's answers.
const loadFoodScholarStats = async () => {
  try {
    const stats = await catalogApi.fetchCatalogStats()
    const totalFor = (key: string) => stats.entities.find(e => e.key === key)?.total ?? -1
    foodScholarStats.value = [
      { label: t('dashboard.about.foodScholar.stats.articles'), value: totalFor('articles') },
      { label: t('dashboard.about.foodScholar.stats.guidelines'), value: totalFor('guidelines') },
      { label: t('dashboard.about.foodScholar.stats.guides'), value: totalFor('guides') }
    ]
  } catch {
    // No stats endpoint / failure → show the about copy without numbers.
    foodScholarStats.value = []
  }
}

const loadRecipeWranglerStats = async () => {
  try {
    const count = await recipeApi.getRecipeCount()
    recipeWranglerStats.value = [
      { label: t('dashboard.about.recipeWrangler.stats.recipes'), value: count }
    ]
  } catch {
    recipeWranglerStats.value = []
  }
}

const userGreeting = computed(() => {
  // First priority: selected member name from household
  if (householdStore.currentMember?.name) {
    return householdStore.currentMember.name
  }

  // Second priority: account given_name or full name
  const user = authStore.currentUser
  if (user?.given_name) {
    return user.given_name
  }
  if (user?.name) {
    return user.name
  }

  return t('dashboard.friend')
})

const { greeting, encouragement, discoveries } = useDashboardData()

type InsightKind = 'did_you_know' | 'tip'

interface InsightSlide {
  kind: InsightKind
  text: string
  evidenceUrn?: string | null
  evidencePassage?: string | null
  evidencePath?: string | null
  // Carried so a guideline citation still resolves when the rule itself is no
  // longer publicly readable — archived, still draft, or outside visibility.
  evidenceGuideUrn?: string | null
  evidencePageNo?: number | null
  evidenceRegion?: string | null
}

const insightSlides = ref<InsightSlide[]>([])
const activeInsightIndex = ref(0)
const insightRotationMs = 5500

const fallbackInsightSlides = computed<InsightSlide[]>(() => {
  const fallbackKey = discoveries[0]?.summaryKey
  const fallbackSummary = fallbackKey ? t(fallbackKey).trim() : ''
  if (!fallbackSummary) return []

  return [{
    kind: 'did_you_know',
    text: fallbackSummary
  }]
})

const insightSlidesForDisplay = computed<InsightSlide[]>(() => {
  return insightSlides.value.length ? insightSlides.value : fallbackInsightSlides.value
})

const activeInsight = computed<InsightSlide>(() => {
  const slides = insightSlidesForDisplay.value
  if (!slides.length) {
    return {
      kind: 'did_you_know',
      text: ''
    }
  }

  const safeIndex = activeInsightIndex.value % slides.length
  // `safeIndex` is a modulo of a non-empty length, so this is always present —
  // the guard above returns early on an empty list.
  return slides[safeIndex] ?? slides[0]!
})

const activeInsightTitle = computed(() => {
  return activeInsight.value.kind === 'tip'
    ? t('dashboard.insights.tipsOfTheDay')
    : t('dashboard.insights.didYouKnow')
})

const activeInsightArticleTarget = computed(() => {
  const slide = activeInsight.value
  const urn = slide.evidenceUrn
  if (!urn) return null

  if (slide.evidencePath) {
    return { path: slide.evidencePath }
  }

  if (urn.startsWith('urn:guideline:') || (!urn.startsWith('urn:') && urn.length > 0)) {
    // The resolver prefers the live rule and falls back to these hints, so a tip
    // whose rule has since been archived still opens its guide at the right page
    // rather than a 404.
    const query: Record<string, string> = {}
    if (slide.evidenceGuideUrn) query.guide = slide.evidenceGuideUrn
    if (slide.evidenceRegion) query.region = slide.evidenceRegion
    if (slide.evidencePageNo) query.pdf_page = String(slide.evidencePageNo)

    const path = `/foodscholar/catalog/guidelines/${encodeURIComponent(urn)}`
    return Object.keys(query).length ? { path, query } : { path }
  }

  const passage = slide.evidencePassage?.trim() || ''
  return passage
    ? { path: `/foodscholar/${urn}`, query: { section: 'abstract', hl: passage } }
    : { path: `/foodscholar/${urn}` }
})

const recommendedRecipes = ref<RecipeSearchResult[]>([])
const loadingRecommendedRecipes = ref(false)
const failedRecommendedImages = ref<Record<string, boolean>>({})

const RECOMMENDED_RECIPES_CACHE_KEY = 'dashboard.recommendedRecipes.v2'
const RECOMMENDED_RECIPES_CACHE_TTL_MS = 20 * 60 * 1000
const RECOMMENDED_RECIPES_POOL_SIZE = 24
const RECOMMENDED_RECIPES_DISPLAY_COUNT = 4

interface RecommendedRecipesCachePayload {
  savedAt: number
  /** Whose profile the sample was drawn for: member and filters. */
  scope?: string
  recipes: RecipeSearchResult[]
}

const shuffleList = <T,>(items: T[]): T[] => {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    // Both indices are within bounds by construction; the swap is written with
    // a tuple so neither side needs a non-null assertion.
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

const readRecommendedRecipesCache = (scope: string): RecipeSearchResult[] | null => {
  if (!import.meta.client) return null

  try {
    const raw = localStorage.getItem(RECOMMENDED_RECIPES_CACHE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<RecommendedRecipesCachePayload>
    if (typeof parsed.savedAt !== 'number' || !Array.isArray(parsed.recipes)) return null
    if (parsed.scope !== scope) return null

    if ((Date.now() - parsed.savedAt) > RECOMMENDED_RECIPES_CACHE_TTL_MS) {
      localStorage.removeItem(RECOMMENDED_RECIPES_CACHE_KEY)
      return null
    }

    return parsed.recipes
  } catch {
    return null
  }
}

const writeRecommendedRecipesCache = (scope: string, recipes: RecipeSearchResult[]) => {
  if (!import.meta.client) return

  const payload: RecommendedRecipesCachePayload = {
    savedAt: Date.now(),
    scope,
    recipes
  }

  try {
    localStorage.setItem(RECOMMENDED_RECIPES_CACHE_KEY, JSON.stringify(payload))
  } catch {
    // ignore cache write errors
  }
}

const recipeKey = (recipe: RecipeSearchResult): string =>
  String(recipe.recipe_id ?? recipe.id ?? '')

/** The profile in use, as search filters: its allergies and its diets. */
const recommendationFilters = async (): Promise<{ allergens: string[], dietTags: string[] }> => {
  const memberId = householdStore.currentMember?.id
  if (!memberId) return { allergens: [], dietTags: [] }
  try {
    const profile = (await householdStore.getMemberProfile(memberId) || {}) as Record<string, unknown>
    return {
      allergens: normalizeAllergens(Array.isArray(profile.allergies) ? profile.allergies : []),
      dietTags: dietTagsForGroups(profile.dietary_groups)
    }
  } catch {
    return { allergens: [], dietTags: [] }
  }
}

const loadRecommendedRecipes = async () => {
  loadingRecommendedRecipes.value = true

  try {
    // "Recipes you might like" must not suggest what the profile in use is
    // allergic to or does not eat: its allergies are hard excludes and its
    // diets hard filters, as on the recipe search page. Without a member, or
    // if the profile cannot be read, the sample stays unfiltered.
    const { allergens, dietTags } = await recommendationFilters()
    const scope = JSON.stringify([householdStore.currentMember?.id ?? null, allergens, dietTags])
    const cachedRecipes = readRecommendedRecipesCache(scope)
    if (cachedRecipes?.length) {
      recommendedRecipes.value = shuffleList(cachedRecipes).slice(0, RECOMMENDED_RECIPES_DISPLAY_COUNT)
      failedRecommendedImages.value = {}
      return
    }

    // Pull a fresh random sample straight from the backend. `sort_by: 'random'`
    // maps to ORDER BY rand() and is evaluated per request, so each load draws a
    // different set — no need for a fixed natural-language query pool.
    const { results } = await recipeApi.searchRecipesByParams({
      sort_by: 'random',
      limit: RECOMMENDED_RECIPES_POOL_SIZE,
      include_facets: false,
      ...(allergens.length ? { exclude_allergens: allergens } : {}),
      ...(dietTags.length ? { diet_tags: dietTags } : {})
    })

    const pool = Array.from(new Map(results.map(recipe => [recipeKey(recipe), recipe])).values())
    writeRecommendedRecipesCache(scope, pool)
    recommendedRecipes.value = shuffleList(pool).slice(0, RECOMMENDED_RECIPES_DISPLAY_COUNT)
    failedRecommendedImages.value = {}
  } catch (err) {
    console.warn('Failed to fetch recommended recipes', err)
    recommendedRecipes.value = []
    failedRecommendedImages.value = {}
  } finally {
    loadingRecommendedRecipes.value = false
  }
}

const markRecommendedImageFailed = (recipeId: string) => {
  failedRecommendedImages.value = {
    ...failedRecommendedImages.value,
    [recipeId]: true
  }
}

// Current time (used for "Now" highlight, but not displayed)
const currentTime = ref(new Date())

const currentMemberId = computed(() => householdStore.currentMember?.id ?? null)
const householdMembers = computed(() => householdStore.householdMembers)
const memberMealPlansById = ref<Record<string, MealPlan | null>>({})
/* The raw response too: `extractTodayPlan` flattens a week into one day, so
   the plan *type* — which decides how a share is scrubbed — is only knowable
   from what the API actually returned. */
const memberCurrentPlansById = ref<Record<string, MemberCurrentPlans | null>>({})

const mealDescriptionFromRecipe = (recipe: MealRecipe | undefined, fallback: string): string => {
  if (!recipe) return fallback
  if (recipe.title?.trim()) return recipe.title.trim()
  if (recipe.ingredients?.trim()) return recipe.ingredients.trim().split(',').slice(0, 3).join(', ')
  if (recipe.directions?.trim()) return recipe.directions.trim()
  return fallback
}

const memberInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  const first = parts[0] ?? ''
  const last = parts[parts.length - 1] ?? ''
  if (parts.length === 1) return first.charAt(0).toUpperCase()
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
}

const getMemberAvatar = (member: HouseholdMember): AvatarConfig | null => {
  if (!member.image_url) return null
  return stringToAvatarConfig(member.image_url)
}

const getMemberAvatarForDisplay = (member: HouseholdMember): AvatarConfig => avatarForMember(member)

const todayMealPlan = computed<MealPlan | null>(() => {
  if (!currentMemberId.value) return null
  return memberMealPlansById.value[currentMemberId.value] ?? null
})

/*
 * Which kind the share is. A weekly plan lives in FoodChat and is scrubbed
 * differently — the id on `todayMealPlan` is the weekly plan's when the card
 * was built from one, so the kind has to match or the server looks in the
 * wrong place.
 */
const shareKind = computed<'daily_meal_plan' | 'weekly_meal_plan'>(() => {
  const memberId = currentMemberId.value
  const plans = memberId ? memberCurrentPlansById.value[memberId] : null
  // Never `meal_plan`: that is the gateway's own table, and nothing shown
  // here comes from it. Every plan on this card is FoodChat's.
  return plans?.plan_type === 'weekly' && plans.weekly_meal_plan
    && plans.weekly_meal_plan.id === todayMealPlan.value?.id
    ? 'weekly_meal_plan'
    : 'daily_meal_plan'
})

/**
 * Who in the household has each meal today, keyed by slot.
 *
 * This used to read `plan.breakfast`, `plan.lunch` and `plan.dinner`, so a
 * snack card said "No members" while the member whose snack it was looked at
 * it. Keyed by the exact slot rather than its kind: a day's second snack is
 * `snack_2`, and who shares the first one says nothing about the second.
 */
const membersBySlot = computed<Record<string, HouseholdMember[]>>(() => {
  const bySlot: Record<string, HouseholdMember[]> = {}

  if (!todayMealPlan.value) {
    return bySlot
  }

  for (const member of householdMembers.value) {
    const plan = memberMealPlansById.value[member.id]
    if (!plan) continue
    for (const meal of planMealsBySlot(plan)) {
      (bySlot[meal.slot] ||= []).push(member)
    }
  }

  return bySlot
})

/**
 * A slot's name on the card: the dashboard's own word for it where there is
 * one, FoodChat's otherwise, and the slot humanised as a last resort. Looked
 * up by KIND — `snack_2` is a snack in every language and needs no key.
 */
const slotLabel = (slot: string): string => {
  const kind = slotKind(slot)
  for (const key of [`dashboard.schedule.meals.${kind}`, `foodChatHome.meals.${kind}`]) {
    if (te(key)) return t(key)
  }
  return humaniseSlot(slot)
}

/** "Side", "Salad", "Dessert" — the same word the FoodChat canvas badges with. */
const plateRoleLabel = (role: string): string => {
  const key = `foodChatHome.mealCard.roles.${String(role || 'main').toLowerCase()}`
  return te(key) ? t(key) : humaniseSlot(role)
}

/**
 * Today's meals from a member's latest FoodChat plan canvas.
 *
 * FoodChat plans are saved canvases (daily or weekly), not date-scheduled
 * entries — the old per-date member meal-plan store is a leftover mechanism
 * nothing populates anymore. A daily canvas maps directly; a weekly canvas
 * (Day 1–7, not calendar-anchored) is treated as Monday-anchored so "today"
 * shows the matching day's meals.
 */
// Weekly planner entries store action-space keys (recipe_title, ...) rather
// than the daily-plan MealRecipe shape — normalize for shared rendering.
//
// The role travels too. It lives on the ENTRY, not on the recipe, and dropping
// it made every plate of a weekly dinner a "main" — the salad beside it was
// then indistinguishable from the dish it went with.
const weeklyEntryToMealRecipe = (entry: WeeklyMealEntry): MealRecipe => {
  const recipe = entry.recipe as Record<string, unknown>
  return {
    recipe_id: String(recipe.recipe_id ?? ''),
    title: String(recipe.recipe_title ?? recipe.title ?? recipe.name ?? ''),
    ingredients: String(recipe.recipe_ingredients ?? recipe.ingredients ?? ''),
    directions: String(recipe.recipe_directions ?? recipe.directions ?? ''),
    role: entry.role ?? 'main',
    nutrition: (recipe.nutrition ?? null) as MealRecipe['nutrition'],
    image_url: (recipe.image_url ?? null) as MealRecipe['image_url']
  }
}

const extractTodayPlan = (plans: MemberCurrentPlans): MealPlan | null => {
  if (plans.plan_type === 'weekly' && plans.weekly_meal_plan) {
    const jsDay = new Date().getDay() // 0=Sun .. 6=Sat
    const planDay = jsDay === 0 ? 7 : jsDay // Day 1=Mon .. 7=Sun

    // Every meal for today, whatever its slot, in the ONE shape `planMeals()`
    // reads: `days -> meals -> plates`.
    //
    // This used to emit `{ meals: [{slot, recipe}] }`, which is not a field on
    // `MealPlan` — `planMeals()` looks for `days`, found nothing, and fell
    // through to the three scalars. So the snack and the dessert this code
    // exists to carry were dropped one line after being collected, and the
    // comment claiming otherwise had been wrong since it was written.
    //
    // Two entries can share a meal_type (a dinner with a side), so they are
    // grouped rather than assumed unique — the same grouping the plan canvas
    // does, for the same reason.
    const todaysEntries = plans.weekly_meal_plan.entries
      .filter(entry => entry.day === planDay && entry.meal_type)
      .sort((a, b) => a.meal_idx - b.meal_idx)

    const meals: PlanMeal[] = []
    for (const entry of todaysEntries) {
      const recipe = weeklyEntryToMealRecipe(entry)
      if (!recipe.recipe_id) continue
      const slot = String(entry.meal_type)
      const existing = meals.find(meal => meal.meal_type === slot)
      if (existing) existing.plates.push(recipe)
      else meals.push({ meal_type: slot, plates: [recipe] })
    }

    if (meals.length > 0) {
      // The three legacy keys stay populated for anything that addresses a slot
      // by name; `days` carries the full set and `planMeals()` prefers it, so
      // nothing renders twice.
      const bySlot: Partial<Record<'breakfast' | 'lunch' | 'dinner', MealRecipe>> = {}
      for (const meal of meals) {
        if (meal.meal_type === 'breakfast' || meal.meal_type === 'lunch' || meal.meal_type === 'dinner') {
          bySlot[meal.meal_type] = meal.plates[0]
        }
      }
      return {
        id: plans.weekly_meal_plan.id,
        created_at: plans.weekly_meal_plan.created_at,
        days: [{ day: planDay, meals }],
        breakfast: bySlot.breakfast,
        lunch: bySlot.lunch,
        dinner: bySlot.dinner
      }
    }
  }
  return plans.meal_plan ?? null
}

const loadHouseholdMealPlans = async () => {
  if (!householdMembers.value.length) {
    memberMealPlansById.value = {}
    memberCurrentPlansById.value = {}
    return
  }

  const entries = await Promise.all(
    householdMembers.value.map(async (member) => {
      try {
        const plans = await foodchatApi.getMemberCurrentPlans(member.id)
        return [member.id, extractTodayPlan(plans), plans] as const
      } catch {
        return [member.id, null, null] as const
      }
    })
  )

  const next: Record<string, MealPlan | null> = {}
  const raw: Record<string, MemberCurrentPlans | null> = {}
  for (const [memberId, mealPlan, plans] of entries) {
    next[memberId] = mealPlan
    raw[memberId] = plans
  }

  memberMealPlansById.value = next
  memberCurrentPlansById.value = raw
}

watch(
  [currentMemberId, () => householdMembers.value.map(member => member.id).join(',')],
  () => {
    void loadHouseholdMealPlans()
  },
  { immediate: true }
)

// Meal schedule data
interface ScheduleRow {
  id: string
  name: string
  time: string
  icon: string
  recipeId: string | null
  description: string
  plates: Array<{ id: string, role: string, badgeClass: string, title: string, recipeId: string | null }>
  members: HouseholdMember[]
  isNow: boolean
}

/** `08:00` -> 480. `null` for a slot with no clock hint. */
const minutesOfClock = (time: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

const upcomingMeals = computed<ScheduleRow[]>(() => {
  const now = currentTime.value
  const currentTimeInMinutes = now.getHours() * 60 + now.getMinutes()

  // "Now" is the hour after a meal's time. A slot with no time — a snack the
  // plan put first, before anything with an hour of its own — is never "now",
  // because nobody said when it is.
  const isNowAt = (time: string) => {
    const at = minutesOfClock(time)
    return at !== null && currentTimeInMinutes >= at && currentTimeInMinutes < at + 60
  }

  // The plan's OWN meals, one card each, in the plan's OWN order.
  //
  // This used to be three fixed rows plus an "extras" list, and every plate
  // beyond a main became its own row labelled "Lunch · Side". A member with a
  // two-plate lunch and dinner read:
  //
  //   Breakfast   No breakfast planned yet
  //   Lunch       1 recipe = 4 dinners: Herby onion rice
  //   Lunch · Side  Sautéed Peppers
  //   Dinner      Moroccan pumpkin, chickpea and haloumi burgers
  //   Dinner · Side  Beans and peas in ginger dressing
  //
  // Five rows for two meals, and a breakfast reported as missing from a plan
  // that was never asked to have one. The plates belong to their meal, and the
  // shape of the plan is the shape of the plan.
  //
  // Nor are the cards re-sorted by clock time. The order is the member's — "put
  // the snack before lunch" is a thing FoodChat now does — and the times are
  // derived FROM that order by `planMealsBySlot`, so sorting by them again
  // could only ever move a slot that has no time to the end of the day.
  const grouped = planMealsBySlot(todayMealPlan.value)
  if (grouped.length) {
    return grouped.map((group) => {
      const main = group.plates.find(p => p.role === 'main') ?? group.plates[0]!
      const time = group.time ?? ''
      return {
        id: `slot-${group.slot}`,
        name: slotLabel(group.slot),
        time,
        icon: group.icon,
        recipeId: main.recipe.recipe_id || null,
        description: mealDescriptionFromRecipe(main.recipe, ''),
        // The rest of the meal, badged by what it is and linking to its own
        // recipe. Rendered under the main rather than beside it, which is what
        // the canvas does too.
        plates: group.plates
          .filter(plate => plate !== main)
          .map(plate => ({
            id: `${group.slot}-${plate.recipe.recipe_id}`,
            role: plateRoleLabel(plate.role),
            badgeClass: plateRoleBadgeClass(plate.role),
            title: plate.recipe.title,
            recipeId: plate.recipe.recipe_id || null
          })),
        members: membersBySlot.value[group.slot] ?? [],
        isNow: isNowAt(time)
      }
    })
  }

  // No plan at all — the three canonical rows, so the widget shows a schedule
  // rather than a blank card. This is the ONLY case they are invented: a plan
  // that exists gets to say what shape it is, and "no breakfast planned yet"
  // on a deliberate lunch-and-dinner day reads as a gap the member left.
  const canonical = [
    { slot: 'breakfast', time: '08:00', icon: 'i-lucide-coffee', fallback: t('dashboard.schedule.noBreakfast') },
    { slot: 'lunch', time: '13:00', icon: 'i-lucide-utensils', fallback: t('dashboard.schedule.noLunch') },
    { slot: 'dinner', time: '19:30', icon: 'i-lucide-moon', fallback: t('dashboard.schedule.noDinner') }
  ]
  return canonical.map(meal => ({
    id: meal.slot,
    name: slotLabel(meal.slot),
    time: meal.time,
    icon: meal.icon,
    recipeId: null,
    description: meal.fallback,
    plates: [],
    members: membersBySlot.value[meal.slot] ?? [],
    isNow: isNowAt(meal.time)
  }))
})

/** As many columns as the day has meals — four across for a day with a snack. */
const scheduleGridClass = computed(() => mealGridColumns(upcomingMeals.value.length))

let timeInterval: NodeJS.Timeout | null = null
let insightInterval: NodeJS.Timeout | null = null

let observer: IntersectionObserver | null = null

const normalizeTipText = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []

  return value
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.trim())
    .filter(Boolean)
}

const normalizeTipDetails = (value: unknown): Array<{ text: string, evidenceUrn: string | null, evidencePassage: string | null, evidenceGuideUrn: string | null, evidencePageNo: number | null, evidenceRegion: string | null }> => {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const record = item as Record<string, unknown>
      const maybeText = record.text
      const evidence = record.evidence
      const maybeUrn = evidence && typeof evidence === 'object' ? (evidence as Record<string, unknown>).urn : null
      const maybePassage = evidence && typeof evidence === 'object' ? (evidence as Record<string, unknown>).passage : null
      const evidenceRecord = evidence && typeof evidence === 'object' ? evidence as Record<string, unknown> : {}
      const maybeGuideUrn = evidenceRecord.guide_urn
      const maybePageNo = evidenceRecord.page_no
      const maybeRegion = evidenceRecord.region

      const text = typeof maybeText === 'string' ? maybeText.trim() : ''
      if (!text) return null

      const evidenceUrn = typeof maybeUrn === 'string' && maybeUrn.trim() ? maybeUrn.trim() : null
      const evidencePassage = typeof maybePassage === 'string' && maybePassage.trim() ? maybePassage.trim() : null
      return {
        text,
        evidenceUrn,
        evidencePassage,
        evidenceGuideUrn: typeof maybeGuideUrn === 'string' && maybeGuideUrn.trim() ? maybeGuideUrn.trim() : null,
        evidencePageNo: typeof maybePageNo === 'number' ? maybePageNo : null,
        evidenceRegion: typeof maybeRegion === 'string' && maybeRegion.trim() ? maybeRegion.trim() : null
      }
    })
    .filter((item): item is { text: string, evidenceUrn: string | null, evidencePassage: string | null, evidenceGuideUrn: string | null, evidencePageNo: number | null, evidenceRegion: string | null } => Boolean(item))
}

const normalizeInsightSlides = (result: QaTipsResult | null | undefined): InsightSlide[] => {
  const didYouKnowDetails = normalizeTipDetails(result?.did_you_know_detail)
  const tipsDetails = normalizeTipDetails(result?.tips_detail)

  const didYouKnow = (didYouKnowDetails.length ? didYouKnowDetails : normalizeTipText(result?.did_you_know).map(text => ({ text, evidenceUrn: null, evidencePassage: null, evidenceGuideUrn: null, evidencePageNo: null, evidenceRegion: null })))
    .map(detail => ({
      kind: 'did_you_know' as const,
      ...detail
    }))

  const tips = (tipsDetails.length ? tipsDetails : normalizeTipText(result?.tips).map(text => ({ text, evidenceUrn: null, evidencePassage: null, evidenceGuideUrn: null, evidencePageNo: null, evidenceRegion: null })))
    .map(detail => ({
      kind: 'tip' as const,
      ...detail
    }))

  const merged: InsightSlide[] = []
  const maxLength = Math.max(didYouKnow.length, tips.length)

  for (let index = 0; index < maxLength; index += 1) {
    const fact = didYouKnow[index]
    const tip = tips[index]
    if (fact) merged.push(fact)
    if (tip) merged.push(tip)
  }

  return merged
}

const restartInsightRotation = () => {
  if (insightInterval) {
    clearInterval(insightInterval)
    insightInterval = null
  }

  const slideCount = insightSlidesForDisplay.value.length
  if (slideCount <= 1) return

  insightInterval = setInterval(() => {
    const currentCount = insightSlidesForDisplay.value.length
    if (!currentCount) return

    activeInsightIndex.value = (activeInsightIndex.value + 1) % currentCount
  }, insightRotationMs)
}

const resolveGuideEvidencePaths = async (slides: InsightSlide[]): Promise<InsightSlide[]> => {
  const guideUrns = [...new Set(
    slides
      .map(s => s.evidenceUrn)
      .filter((urn): urn is string => typeof urn === 'string' && urn.startsWith('urn:guide:'))
  )]

  if (!guideUrns.length) return slides

  const pathByUrn = new Map<string, string>()
  await Promise.all(
    guideUrns.map(async (urn) => {
      try {
        const guide = await catalogApi.getGuide(urn)
        pathByUrn.set(urn, buildGuideDetailPath(guide.region, guide.urn))
      } catch {
        // guide not in catalog — link will be omitted
      }
    })
  )

  return slides.map(slide =>
    slide.evidenceUrn && pathByUrn.has(slide.evidenceUrn)
      ? { ...slide, evidencePath: pathByUrn.get(slide.evidenceUrn) }
      : slide
  )
}

const loadFoodScholarInsights = async () => {
  try {
    // Personalized to the active member's accumulated profile when one
    // exists; FoodScholar falls back to generic daily tips otherwise.
    const response = await foodscholarApi.listTips(currentMemberId.value, locale.value)
    const slides = normalizeInsightSlides(response)
    insightSlides.value = await resolveGuideEvidencePaths(slides)
  } catch (err) {
    console.warn('Failed to fetch FoodScholar tips', err)
    insightSlides.value = []
  } finally {
    activeInsightIndex.value = 0
    restartInsightRotation()
  }
}

// Tips are member-contextual — refresh when the active member switches.
watch(currentMemberId, () => {
  void loadFoodScholarInsights()
})

// ...and they are generated IN a language, so switching locale has to refetch
// rather than leave the previous language's sentence under a translated
// caption — which is the mixed-language dashboard WF-10 reported.
watch(locale, () => {
  void loadFoodScholarInsights()
})

onMounted(() => {
  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -80px 0px',
    threshold: 0.1
  }

  observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible')
        observer?.unobserve(entry.target)
      }
    })
  }, observerOptions)

  document.querySelectorAll('.scroll-fade-in').forEach((el) => {
    observer?.observe(el)
  })

  if (!householdMembers.value.length && householdStore.currentHousehold?.id) {
    void householdStore.fetchMembers()
  }

  timeInterval = setInterval(() => {
    currentTime.value = new Date()
  }, 60000)

  loadFoodScholarInsights()
  void loadRecommendedRecipes()
  void loadFoodScholarStats()
  void loadRecipeWranglerStats()
})

onUnmounted(() => {
  observer?.disconnect()
  if (timeInterval) {
    clearInterval(timeInterval)
  }
  if (insightInterval) {
    clearInterval(insightInterval)
  }
})
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&display=swap');

@font-face {
  font-family: 'ClaudeDisplay';
  src: url('https://assets-proxy.anthropic.com/claude-ai/v2/assets/v1/c66fc489e-C-BHYa_K.woff2') format('woff2');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}

.font-serif {
  font-family: 'Cormorant Garamond', Georgia, serif;
}

.font-claude {
  font-family: 'ClaudeDisplay', 'Cormorant Garamond', Georgia, serif;
  font-weight: normal;
}

.scroll-fade-in {
  opacity: 0;
  transform: translateY(40px);
  transition: opacity 0.8s ease-out, transform 0.8s ease-out;
  transition-delay: var(--delay, 0s);
}

.scroll-fade-in.is-visible {
  opacity: 1;
  transform: translateY(0);
}

.insight-slide-enter-active,
.insight-slide-leave-active {
  transition: opacity 0.38s ease, transform 0.38s ease;
}

.insight-slide-enter-from {
  opacity: 0;
  transform: translateX(14px);
}

.insight-slide-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

.insight-text-clamp {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.insight-tip-emphasis {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-size: 1.2rem;
  font-weight: 500;
  letter-spacing: 0.01em;
}

html { scroll-behavior: smooth; }
</style>
