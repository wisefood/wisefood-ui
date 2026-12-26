<template>
  <div class="min-h-screen flex flex-col bg-gradient-to-br from-earth-1 via-white to-earth-2 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950">
    <!-- Header -->
    <RecipesRecipeWranglerHeader back-to="/dashboard" :back-label="t('recipeWrangler.backToDashboard')" />

    <!-- Page tab switcher -->
    <div class="border-b border-zinc-200 dark:border-zinc-800 bg-white/40 dark:bg-zinc-900/40 backdrop-blur-sm">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 flex justify-center">
        <div class="flex gap-0">
          <button
            type="button"
            :class="[
              'px-5 py-3 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'search'
                ? 'border-brandg-500 text-brandg-600 dark:text-brandg-400'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            ]"
            @click="activeTab = 'search'"
          >
            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-search" class="w-3.5 h-3.5" />
              Recipe Search
            </span>
          </button>
          <button
            type="button"
            :class="[
              'px-5 py-3 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'analyze'
                ? 'border-brandg-500 text-brandg-600 dark:text-brandg-400'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            ]"
            data-flows="recipes-analyzer-tab"
            @click="activeTab = 'analyze'"
          >
            <span class="flex items-center gap-1.5">
              <UIcon name="i-lucide-flask-conical" class="w-3.5 h-3.5" />
              Analyze Recipe
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <main
      class="flex-1 flex flex-col max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-12"
      :class="{ 'pb-24 sm:pb-12': showCompareBar }"
    >
      <!-- Search Bar -->
      <section v-if="activeTab === 'search'" class="mb-8 sm:mb-12">
        <div class="max-w-2xl mx-auto">
          <div
            ref="searchBoxRef"
            class="relative"
            data-flows="recipes-search-input"
          >
            <UIcon name="i-lucide-search" class="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-zinc-400" />
            <input
              v-model="searchQuery"
              type="text"
              enterkeyhint="search"
              :placeholder="t('recipeWrangler.search.placeholder')"
              :aria-label="t('recipeWrangler.search.placeholder')"
              aria-describedby="recipe-search-hint"
              class="w-full pl-11 sm:pl-12 pr-14 sm:pr-16 py-3 sm:py-4 rounded-2xl bg-stone-100 dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-brandg-500 text-base"
              @input="handleSearchInput"
              @focus="handleSearchInput"
              @keydown.enter.prevent="handleSearchEnter"
              @keydown.down.prevent="handleSearchArrowDown"
              @keydown.up.prevent="handleSearchArrowUp"
              @keydown.esc.prevent="clearAutocomplete"
            />
            <button
              type="button"
              :aria-label="t('recipeWrangler.search.button')"
              @click="performSearch"
              :disabled="!searchQuery.trim() || loading"
              class="absolute right-2 top-1/2 -translate-y-1/2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-brandg-500 hover:bg-brandg-600 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 text-white text-sm font-medium transition-colors disabled:cursor-not-allowed"
            >
              <UIcon v-if="loading" name="i-lucide-loader-2" class="w-4 h-4 animate-spin" />
              <UIcon v-else name="i-lucide-search" class="w-4 h-4" />
            </button>

            <div
              v-if="showAutocomplete && (autocompleteSuggestions.length > 0 || autocompleteLoading)"
              class="absolute left-0 right-0 mt-2 z-20 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 shadow-lg overflow-hidden"
            >
              <div v-if="autocompleteLoading" class="px-4 py-3 text-sm text-zinc-500 dark:text-zinc-400">
                Loading suggestions...
              </div>
              <template v-else>
                <button
                  v-for="(suggestion, suggestionIndex) in autocompleteSuggestions"
                  :key="suggestion.recipe_id || suggestion.title"
                  type="button"
                  @mousedown.prevent="selectSuggestion(suggestion)"
                  :class="[
                    'w-full text-left px-4 py-2.5 text-sm transition-colors',
                    activeAutocompleteIndex === suggestionIndex
                      ? 'bg-brandg-50 text-brandg-700 dark:bg-brandg-900/30 dark:text-brandg-200'
                      : 'text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                  ]"
                >
                  {{ suggestion.title }}
                </button>
              </template>
            </div>
          </div>

          <p
            id="recipe-search-hint"
            class="mt-3 text-sm text-zinc-600 dark:text-zinc-400"
          >
            {{ t('recipeWrangler.search.hint') }}
          </p>
          <div
            v-if="!searchQuery"
            class="mt-3 flex flex-wrap gap-2"
          >
            <button
              v-for="example in EXAMPLE_PROMPTS"
              :key="example"
              type="button"
              class="min-h-11 rounded-2xl bg-brandg-50 px-4 py-2 text-left text-sm text-zinc-700 transition-colors hover:bg-brandg-100 dark:bg-brandg-900/20 dark:text-zinc-200 dark:hover:bg-brandg-900/40"
              @click="searchQuery = t(`recipeWrangler.search.examples.${example}`); performSearch()"
            >
              {{ t(`recipeWrangler.search.examples.${example}`) }}
            </button>
          </div>

          <!-- Recent Searches -->
          <div v-if="recipeStore.searchHistory.length > 0 && !searchQuery" class="mt-3 flex flex-wrap gap-2">
            <span class="text-xs text-zinc-500 dark:text-zinc-400 w-full mb-1">{{ t('recipeWrangler.search.recentSearches') }}</span>
            <button
              v-for="query in recipeStore.recentSearches.slice(0, 5)"
              :key="query"
              type="button"
              @click="searchQuery = query; performSearch()"
              class="px-3 py-1 rounded-full text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-green-100 dark:hover:bg-green-900/30 hover:text-brandg-600 dark:hover:text-brandg-400 transition-colors"
            >
              {{ query }}
            </button>
          </div>
        </div>
      </section>

      <!-- Recipe Analyzer -->
      <section v-if="activeTab === 'analyze'" class="mb-8 sm:mb-12">
        <div class="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/70 p-5 sm:p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2 class="text-lg sm:text-xl font-semibold text-zinc-900 dark:text-white">
                {{ t('recipeWrangler.analyzer.title') }}
              </h2>
              <p class="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                {{ t('recipeWrangler.analyzer.description') }}
              </p>
            </div>
          </div>

          <div class="mt-4">
            <textarea
              v-model="analysisInput"
              rows="8"
              data-flows="recipes-analyzer-input"
              :placeholder="t('recipeWrangler.analyzer.placeholder')"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white px-4 py-3 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-brandg-500"
            />
            <p class="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {{ t('recipeWrangler.analyzer.formatHint') }}
            </p>
          </div>

          <div class="mt-4 flex items-center gap-3 flex-wrap">
            <button
              type="button"
              data-flows="recipes-analyzer-analyze"
              @click="runRecipeAnalysis"
              :disabled="analysisLoading || !analysisInput.trim()"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brandg-500 hover:bg-brandg-600 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 text-white text-sm font-medium transition-colors disabled:cursor-not-allowed"
            >
              <UIcon v-if="analysisLoading" name="i-lucide-loader-2" class="w-4 h-4 animate-spin" />
              <UIcon v-else name="i-lucide-flask-conical" class="w-4 h-4" />
              <span>{{ analysisLoading ? t('recipeWrangler.analyzer.analyzing') : t('recipeWrangler.analyzer.analyze') }}</span>
            </button>

            <div
              class="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/40 p-1 gap-1"
              data-flows="recipes-analyzer-region"
            >
              <button
                v-for="region in ANALYSIS_REGIONS"
                :key="region"
                type="button"
                :disabled="analysisLoading"
                @click="changeAnalysisRegion(region)"
                :class="[
                  'px-3 py-1 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50',
                  analysisRegion === region
                    ? 'bg-brandg-500 text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                ]"
              >
                {{ region }}
              </button>
            </div>

            <button
              v-if="analysisResult"
              type="button"
              @click="showCalculationDetails = !showCalculationDetails"
              class="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-sm font-medium transition-colors"
            >
              <UIcon name="i-lucide-calculator" class="w-4 h-4" />
              <span>{{ showCalculationDetails ? 'Hide Calculation Details' : 'Show Calculation Details' }}</span>
            </button>
          </div>

          <p v-if="analysisError" class="mt-4 text-sm text-red-600 dark:text-red-400">
            {{ analysisError }}
          </p>

          <div
            v-if="analysisResult"
            class="mt-6"
            data-flows="recipes-analyzer-results"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 class="text-lg sm:text-xl font-semibold text-zinc-900 dark:text-white">
                Analysis Results: {{ analysisResult.title }}
              </h3>
              <!-- Only the new matcher's analyses can be improved; the backend refuses older ones. -->
              <RecipesAnalysedRecipeImprove
                v-if="analysisAsReceived?.matching_metadata?.catalogue_release"
                :analysis="analysisAsReceived"
                :region="analysisResultRegion ?? analysisRegion"
              />
            </div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div class="rounded-xl border border-brand-200 dark:border-brand-800 p-3 bg-gradient-to-br from-brand-50 to-brand-100 dark:from-brand-900/20 dark:to-brand-800/20">
                <p class="text-sm text-brand-700 dark:text-brand-300">Calories / serving</p>
                <p class="text-xl font-semibold text-zinc-900 dark:text-white">{{ analyzedCalories }}</p>
              </div>
              <div class="rounded-xl border border-brandg-200 dark:border-brandg-800 p-3 bg-gradient-to-br from-brandg-50 to-brandg-100 dark:from-brandg-900/20 dark:to-brandg-800/20">
                <p class="text-sm text-brandg-700 dark:text-brandg-300">Protein / serving</p>
                <p class="text-xl font-semibold text-zinc-900 dark:text-white">{{ analyzedProtein }} g</p>
              </div>
              <div class="rounded-xl border border-brandp-200 dark:border-brandp-800 p-3 bg-gradient-to-br from-brandp-50 to-brandp-100 dark:from-brandp-900/20 dark:to-brandp-800/20">
                <p class="text-sm text-brandp-700 dark:text-brandp-300">Carbs / serving</p>
                <p class="text-xl font-semibold text-zinc-900 dark:text-white">{{ analyzedCarbs }} g</p>
              </div>
              <div class="rounded-xl border border-brand-200 dark:border-brandg-800 p-3 bg-gradient-to-br from-brand-50 to-brandg-50 dark:from-brand-900/20 dark:to-brandg-900/20">
                <p class="text-sm text-brand-700 dark:text-brandg-300">Fat / serving</p>
                <p class="text-xl font-semibold text-zinc-900 dark:text-white">{{ analyzedFat }} g</p>
              </div>
            </div>
            <div class="mt-3 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 bg-zinc-50 dark:bg-zinc-800/50 flex items-center justify-between">
              <div>
                <p class="text-sm text-zinc-500 dark:text-zinc-400">Nutri-Score</p>
                <p class="text-sm text-zinc-600 dark:text-zinc-300">Calculated from analyzed nutrition totals.</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-sm text-zinc-500 dark:text-zinc-400">Color:</span>
                <span :class="nutriScoreBadgeClass">{{ nutriScoreGrade }}</span>
              </div>
            </div>

            <!-- Carbon footprint and cost. They come from the same profile call
                 as the nutrition but had nowhere to show. A block renders only
                 when the backend graded it, and an ungraded cost says why
                 instead of wearing an "unknown" band. -->
            <div
              v-if="analysisHasFootprintOrCost"
              class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div
                v-if="analysisSustainabilityLevel"
                class="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 bg-zinc-50 dark:bg-zinc-800/50"
              >
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-lucide-leaf"
                    class="w-4 h-4 text-brandg-500 dark:text-brandg-400 flex-shrink-0"
                  />
                  <p class="text-sm text-zinc-500 dark:text-zinc-400">
                    {{ t('recipeWrangler.detail.sustainability.label') }}
                  </p>
                  <span :class="['ml-auto text-sm font-semibold', analysisSustainabilityLevel.textClass]">
                    {{ t(`recipeWrangler.detail.sustainability.levels.${analysisSustainabilityLevel.key}`) }}
                  </span>
                </div>
                <div class="mt-2 h-2 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                  <div
                    :class="['h-full bg-gradient-to-r rounded-full', analysisSustainabilityLevel.barClass]"
                    :style="{ width: `${analysisSustainabilityLevel.pct}%` }"
                  />
                </div>
                <p class="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                  {{ t('recipeWrangler.detail.sustainability.perServing', { value: formatNumber(analysisSustainabilityPerServing) }) }}
                </p>
                <p
                  v-if="analysisSustainabilityLowCoverage && analysisSustainabilityCoveragePct !== null"
                  class="mt-1 text-xs text-amber-700 dark:text-amber-400"
                >
                  {{ t('recipeWrangler.analyzer.sustainability.lowCoverage', { value: analysisSustainabilityCoveragePct }) }}
                </p>
              </div>

              <div
                v-if="analysisCostFacet"
                class="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 bg-zinc-50 dark:bg-zinc-800/50"
              >
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-lucide-coins"
                    class="w-4 h-4 text-brandg-500 dark:text-brandg-400 flex-shrink-0"
                  />
                  <p class="text-sm text-zinc-500 dark:text-zinc-400">
                    {{ t('recipeWrangler.recipe.cost.label') }}
                  </p>
                  <template v-if="analysisCostLevel">
                    <span
                      :class="['ml-auto text-sm font-black tracking-tight', analysisCostLevel.textClass]"
                      aria-hidden="true"
                    >{{ analysisCostLevel.symbol }}</span>
                    <span :class="['text-sm font-semibold', analysisCostLevel.textClass]">
                      {{ t(`recipeWrangler.recipe.cost.levels.${analysisCostLevel.key}`) }}
                    </span>
                  </template>
                  <span
                    v-else
                    class="ml-auto text-sm font-medium text-zinc-500 dark:text-zinc-400"
                  >
                    {{ t('recipeWrangler.analyzer.cost.unavailable') }}
                  </span>
                </div>
                <p
                  v-if="analysisCostExplanation"
                  class="mt-2 text-sm text-zinc-600 dark:text-zinc-300"
                >
                  {{ analysisCostExplanation }}
                </p>
                <p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {{ t('recipeWrangler.analyzer.cost.regionHint', { region: analysisCostFacet.region }) }}
                </p>
              </div>
            </div>

            <!-- Model-suggested classification: course, cuisine, flavour, mood.
                 Same chip treatment as the detail page, so a facet looks the
                 same before and after a recipe is saved. The block renders only
                 when there is something to say — a model that abstained on
                 every facet is a quiet result, not an empty panel — and a
                 failed annotation is reported here rather than as an analysis
                 error, because the nutrition profile above it is still valid. -->
            <div
              v-if="analysisHasAnnotations || analysisAnnotationWarning"
              class="mt-3 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 bg-zinc-50 dark:bg-zinc-800/50"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p class="text-sm text-zinc-500 dark:text-zinc-400">
                    {{ t('recipeWrangler.analyzer.facets.title') }}
                  </p>
                  <p class="text-sm text-zinc-600 dark:text-zinc-300">
                    {{ t('recipeWrangler.analyzer.facets.hint') }}
                  </p>
                </div>
                <span
                  v-if="analysisAnnotationConfidence !== null"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-brandg-100 dark:bg-brandg-900/40 text-brandg-700 dark:text-brandg-300 border border-brandg-200 dark:border-brandg-700"
                  :title="t('recipeWrangler.analyzer.facets.confidenceHint')"
                >
                  <UIcon
                    name="i-lucide-sparkles"
                    class="w-3 h-3"
                  />
                  {{ t('recipeWrangler.analyzer.facets.confidence', { value: analysisAnnotationConfidence }) }}
                </span>
              </div>

              <p
                v-if="analysisAnnotationWarning"
                class="mt-2 text-sm text-amber-700 dark:text-amber-400"
                :title="analysisAnnotationWarning"
              >
                {{ t('recipeWrangler.analyzer.facets.warning') }}
              </p>

              <div
                v-if="analysisHasAnnotations"
                class="mt-3 flex flex-col gap-2"
              >
                <div
                  v-if="analysisCourseChips.length"
                  class="flex flex-wrap items-center gap-2"
                >
                  <span class="inline-flex items-center gap-1.5 w-28 flex-shrink-0 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    <UIcon
                      name="i-lucide-utensils"
                      class="w-3.5 h-3.5 text-brandg-500"
                    />
                    {{ t('recipeWrangler.analyzer.facets.course_types') }}
                  </span>
                  <span
                    v-for="chip in analysisCourseChips"
                    :key="`course-${chip.value}`"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-600"
                  >
                    <UIcon
                      :name="chip.icon"
                      class="w-3.5 h-3.5 text-brandg-500"
                    />
                    {{ chip.label }}
                  </span>
                </div>
                <div
                  v-for="group in analysisAnnotationGroups"
                  :key="group.key"
                  class="flex flex-wrap items-center gap-2"
                >
                  <span class="inline-flex items-center gap-1.5 w-28 flex-shrink-0 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    <UIcon
                      :name="group.icon"
                      class="w-3.5 h-3.5 text-brandg-500"
                    />
                    {{ group.title }}
                  </span>
                  <span
                    v-for="chip in group.chips"
                    :key="`${group.key}-${chip.value}`"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-600"
                  >
                    <span
                      v-if="chip.emoji"
                      aria-hidden="true"
                    >{{ chip.emoji }}</span>
                    {{ chip.label }}
                  </span>
                </div>
              </div>
            </div>

            <div
              v-if="showCalculationDetails"
              class="mt-5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden"
            >
              <!-- Panel header -->
              <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60">
                <div class="flex items-center gap-3">
                  <div class="p-2 rounded-lg bg-brandg-100 dark:bg-brandg-900/40">
                    <UIcon name="i-lucide-microscope" class="w-4 h-4 text-brandg-600 dark:text-brandg-400" />
                  </div>
                  <div>
                    <h4 class="text-sm font-semibold text-zinc-900 dark:text-white leading-tight">Nutrition Profiling Pipeline</h4>
                    <p class="text-xs text-zinc-500 dark:text-zinc-400">
                      Source:
                      <a :href="nutritionSourceUrl" target="_blank" rel="noopener noreferrer" class="text-brandg-600 dark:text-brandg-400 hover:underline">{{ nutritionSourceLabel }}</a>
                      · Nutri-Score:
                      <a href="https://nutriscore.blog/2022/12/25/spreadsheet-to-calculate-the-updated-version-of-the-nutri-score/" target="_blank" rel="noopener noreferrer" class="text-brandg-600 dark:text-brandg-400 hover:underline">reference</a>
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-brandg-100 dark:bg-brandg-900/40 text-brandg-700 dark:text-brandg-300 border border-brandg-200 dark:border-brandg-700">
                    <span class="w-1.5 h-1.5 rounded-full bg-brandg-500"></span>
                    {{ matchedWeightCount }} matched
                  </span>
                  <span v-if="unmatchedWeightCount > 0" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700">
                    <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    {{ unmatchedWeightCount }} unmatched
                  </span>
                </div>
              </div>

              <!-- Unified table -->
              <div v-if="analysisIngredientRows.length" class="p-5">
                <div class="rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden shadow-sm">
                  <div ref="analysisScrollRef" class="overflow-x-auto">
                    <table class="min-w-full text-xs">
                      <thead>
                        <tr class="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-700">
                          <th class="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap w-8"></th>
                          <th class="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">#</th>
                          <th class="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Ingredient</th>
                          <th class="px-4 py-3 text-left font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Parsed Qty · Unit</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Weight (g)</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">kcal/100g</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Protein/100g</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Carbs/100g</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">Fat/100g</th>
                          <th class="px-4 py-3 text-right font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider whitespace-nowrap">CO₂</th>
                        </tr>
                      </thead>
                      <tbody>
                        <template v-for="(item, idx) in analysisIngredientRows" :key="`row-${idx}`">
                          <!-- Primary row -->
                          <tr
                            @click="analysisExpandedRow = analysisExpandedRow === idx ? null : idx"
                            :class="[
                              'cursor-pointer transition-colors border-t border-zinc-100 dark:border-zinc-800',
                              analysisWeightDetails[idx]?.error
                                ? 'bg-red-50/40 dark:bg-red-900/10 hover:bg-red-50/70 dark:hover:bg-red-900/20'
                                : analysisExpandedRow === idx
                                  ? 'bg-brandg-50/60 dark:bg-brandg-900/15'
                                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                            ]"
                          >
                            <td class="pl-3 pr-1 py-3 w-8">
                              <UIcon
                                :name="analysisExpandedRow === idx ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
                                class="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 transition-transform"
                              />
                            </td>
                            <td class="px-4 py-3 text-zinc-400 dark:text-zinc-600 font-mono">{{ idx + 1 }}</td>
                            <td class="px-4 py-3 font-semibold text-zinc-900 dark:text-white whitespace-nowrap max-w-[200px] truncate" :title="String(item.ingredient || item.name || '')">
                              {{ item.ingredient || item.name || '—' }}
                            </td>
                            <td class="px-4 py-3 whitespace-nowrap">
                              <span v-if="analysisWeightDetails[idx]?.parsed_quantity" class="inline-flex items-center gap-1">
                                <span class="font-semibold text-zinc-900 dark:text-white">{{ analysisWeightDetails[idx]?.parsed_quantity }}</span>
                                <span class="text-zinc-500 dark:text-zinc-400">{{ analysisWeightDetails[idx]?.parsed_unit || '' }}</span>
                              </span>
                              <span v-else class="text-zinc-400">—</span>
                            </td>
                            <td class="px-4 py-3 text-right font-mono font-semibold whitespace-nowrap">
                              <span :class="item.weight_g != null ? 'text-brandg-700 dark:text-brandg-300' : 'text-zinc-400'">
                                {{ item.weight_g != null ? formatNumber(item.weight_g) + ' g' : (analysisWeightDetails[idx]?.weight_grams != null ? formatNumber(analysisWeightDetails[idx]?.weight_grams) + ' g' : '—') }}
                              </span>
                            </td>
                            <td class="px-4 py-3 text-right font-mono text-zinc-700 dark:text-zinc-300">{{ formatNumber(item.energy_kcal_per_100g) }}</td>
                            <td class="px-4 py-3 text-right font-mono text-zinc-700 dark:text-zinc-300">{{ formatNumber(item.protein_per_100g) }} g</td>
                            <td class="px-4 py-3 text-right font-mono text-zinc-700 dark:text-zinc-300">{{ formatNumber(item.carbs_per_100g) }} g</td>
                            <td class="px-4 py-3 text-right font-mono text-zinc-700 dark:text-zinc-300">{{ formatNumber(item.fat_per_100g) }} g</td>
                            <td class="px-4 py-3 text-right font-mono text-zinc-500 dark:text-zinc-400">{{ formatNumber(item.contribution) }}</td>
                          </tr>
                          <!-- Accordion detail row -->
                          <Transition
                            enter-active-class="transition-all duration-200 ease-out"
                            enter-from-class="opacity-0"
                            enter-to-class="opacity-100"
                            leave-active-class="transition-all duration-150 ease-in"
                            leave-from-class="opacity-100"
                            leave-to-class="opacity-0"
                          >
                            <tr v-if="analysisExpandedRow === idx" class="border-t-0">
                              <td colspan="10" class="px-0 py-0">
                                <!--
                                  The cell spans a table wider than a phone, so
                                  the detail is pinned to the scroll box's left
                                  edge and capped at its width: it stays in view
                                  however far the columns have been scrolled.
                                -->
                                <div
                                  class="sticky left-0 px-4 sm:px-6 py-4 bg-zinc-50/80 dark:bg-zinc-800/30 border-b border-zinc-200 dark:border-zinc-700"
                                  :style="analysisDetailStyle"
                                >
                                  <!--
                                    One block per matcher: where the weight came from,
                                    which composition-table food the nutrition came from,
                                    which footprint entry the CO₂e came from, and the
                                    priced product when the cost estimate used this
                                    ingredient. A miss is said as one, not drawn as a
                                    dash: an unmatched ingredient is the reason a column
                                    reads 0.
                                  -->
                                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-3">
                                    <div>
                                      <p class="text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5">
                                        {{ t('recipeWrangler.analyzer.matches.weightSource') }}
                                      </p>
                                      <span
                                        v-if="analysisWeightDetails[idx]?.match_type"
                                        :class="[
                                          'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[0.6875rem] font-medium border',
                                          getMatchSourceStyle(analysisWeightDetails[idx]?.match_type)
                                        ]"
                                      >
                                        <UIcon
                                          :name="getMatchSourceIcon(analysisWeightDetails[idx]?.match_type)"
                                          class="w-3 h-3"
                                        />
                                        {{ getWeightSourceLabel(analysisWeightDetails[idx]?.match_type) }}
                                      </span>
                                      <span
                                        v-else
                                        class="text-zinc-500 dark:text-zinc-400"
                                      >{{ t('recipeWrangler.analyzer.matches.noMatch') }}</span>
                                    </div>
                                    <div>
                                      <p class="text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5">
                                        {{ t('recipeWrangler.analyzer.matches.nutrition') }}
                                      </p>
                                      <template v-if="item.matched_nutritional_ingredient">
                                        <p
                                          class="text-zinc-700 dark:text-zinc-300 truncate"
                                          :title="String(item.matched_nutritional_ingredient)"
                                        >
                                          {{ item.matched_nutritional_ingredient }}
                                        </p>
                                        <p class="mt-1 flex flex-wrap items-center gap-1.5">
                                          <span
                                            v-if="similarityPct(item.similarity) !== null"
                                            :class="['font-mono font-semibold', similarityClass(item.similarity)]"
                                          >{{ t('recipeWrangler.analyzer.matches.similarity', { value: similarityPct(item.similarity) }) }}</span>
                                          <span
                                            v-if="confidenceLabel(item.match_confidence)"
                                            :class="['inline-flex items-center px-1.5 py-0.5 rounded-full text-[0.625rem] font-medium border', confidenceClass(item.match_confidence)]"
                                          >{{ confidenceLabel(item.match_confidence) }}</span>
                                        </p>
                                      </template>
                                      <span
                                        v-else
                                        class="text-zinc-500 dark:text-zinc-400"
                                      >{{ t('recipeWrangler.analyzer.matches.noMatch') }}</span>
                                    </div>
                                    <div>
                                      <p class="text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5">
                                        {{ t('recipeWrangler.analyzer.matches.sustainability') }}
                                      </p>
                                      <template v-if="item.matched_sustainability_ingredient">
                                        <p
                                          class="text-zinc-700 dark:text-zinc-300 truncate"
                                          :title="String(item.matched_sustainability_ingredient)"
                                        >
                                          {{ item.matched_sustainability_ingredient }}
                                        </p>
                                        <p class="mt-1 flex flex-wrap items-center gap-1.5">
                                          <span
                                            v-if="toFiniteNumber(item.cf_val) !== null"
                                            class="font-mono text-zinc-600 dark:text-zinc-400"
                                          >{{ t('recipeWrangler.analyzer.matches.footprintFactor', { value: formatNumber(item.cf_val) }) }}</span>
                                          <span
                                            v-if="confidenceLabel(item.sustainability_match_confidence)"
                                            :class="['inline-flex items-center px-1.5 py-0.5 rounded-full text-[0.625rem] font-medium border', confidenceClass(item.sustainability_match_confidence)]"
                                          >{{ confidenceLabel(item.sustainability_match_confidence) }}</span>
                                        </p>
                                      </template>
                                      <span
                                        v-else
                                        class="text-zinc-500 dark:text-zinc-400"
                                      >{{ t('recipeWrangler.analyzer.matches.noMatch') }}</span>
                                    </div>
                                    <div v-if="costContributorFor(item)">
                                      <p class="text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-0.5">
                                        {{ t('recipeWrangler.analyzer.matches.cost') }}
                                      </p>
                                      <p
                                        class="text-zinc-700 dark:text-zinc-300 truncate"
                                        :title="String(costContributorFor(item)?.matched_product || costContributorFor(item)?.ingredient || '')"
                                      >
                                        {{ costContributorFor(item)?.matched_product || costContributorFor(item)?.ingredient }}
                                      </p>
                                      <p class="mt-1 font-mono text-zinc-600 dark:text-zinc-400">
                                        {{ t('recipeWrangler.analyzer.matches.costShare', { value: costContributorFor(item)?.cost_contribution_pct }) }}
                                      </p>
                                    </div>
                                    <div
                                      v-if="analysisWeightDetails[idx]?.error"
                                      class="sm:col-span-2"
                                    >
                                      <p class="text-[0.625rem] font-semibold uppercase tracking-wider text-red-400 dark:text-red-500 mb-0.5">
                                        Error
                                      </p>
                                      <p class="text-red-600 dark:text-red-400">
                                        {{ analysisWeightDetails[idx]?.error }}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          </Transition>
                        </template>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Filters Sidebar Toggle -->
      <section v-if="activeTab === 'search'" class="mb-6 sm:mb-8">
        <div class="flex items-center justify-between gap-3">
          <!--
            One button, two behaviours. On a desktop it folds the panel out
            below; on anything narrower it opens the same panel as a bottom
            sheet, because an eleven-card stack between the search box and
            the results is several screens of scrolling before the first
            recipe. The count is there so a closed sheet still says filters
            are on.
          -->
          <button
            type="button"
            data-flows="recipes-filters-button"
            @click="openFilters"
            :aria-expanded="isCompact ? filtersDrawerOpen : showFilters"
            class="flex items-center gap-2 px-4 py-2 min-h-11 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors text-sm"
          >
            <UIcon name="i-lucide-sliders" class="w-4 h-4" />
            <span class="hidden lg:inline">{{ showFilters ? t('recipeWrangler.filters.hide') : t('recipeWrangler.filters.show') }}</span>
            <span class="lg:hidden">{{ t('recipeWrangler.filters.open') }}</span>
            <span
              v-if="activeFilters.filterCount.value > 0"
              class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-brandg-600 text-white text-[0.6875rem] font-semibold tabular-nums"
            >{{ activeFilters.filterCount.value }}</span>
            <UIcon
              :name="showFilters ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
              class="hidden lg:inline-block w-4 h-4"
            />
          </button>
          <button
            type="button"
            data-flows="recipes-personalized-toggle"
            @click="togglePersonalizedSearch"
            :title="householdStore.currentMember ? t('recipeWrangler.search.personalizedHint') : t('recipeWrangler.search.personalizedNeedsMember')"
            :aria-pressed="personalizedSearch && !!householdStore.currentMember"
            :disabled="!householdStore.currentMember"
            :class="[
              'flex items-center gap-2 px-4 py-2 min-h-11 rounded-lg border transition-colors text-sm',
              personalizedSearch && householdStore.currentMember
                ? 'bg-brandg-500 border-brandg-500 text-white'
                : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700',
              householdStore.currentMember ? '' : 'opacity-60 cursor-not-allowed'
            ]"
          >
            <UIcon name="i-lucide-user-check" class="w-4 h-4" />
            <span>{{ t('recipeWrangler.search.personalized') }}</span>
          </button>
        </div>

        <!-- What is currently narrowing the search, whether or not the panel is open -->
        <RecipesRecipeActiveFilters class="mt-3" @change="handleFilterChange" />

        <!-- Filters Component: inline from lg up -->
        <div v-if="showFilters" class="hidden lg:block mt-4">
          <RecipesRecipeFilters
            :facets="paramSearchFacets"
            @filter-change="handleFilterChange"
            @quick-filter="handleQuickFilter"
            @sort-change="handleFilterChange"
          />
        </div>

        <!--
          Below lg the same panel in a bottom sheet. Every chip still runs the
          search, but through a short debounce, so tapping four allergens in a
          row is one request rather than four; the footer shows the live count
          and closing the sheet by any route flushes whatever is pending.
        -->
        <UDrawer
          v-model:open="filtersDrawerOpen"
          :title="t('recipeWrangler.filters.title')"
          :ui="{
            content: 'bg-zinc-50 dark:bg-zinc-950',
            container: 'pb-0',
            footer: 'sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(1rem,var(--wf-safe-bottom))] bg-zinc-50 dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800'
          }"
        >
          <template #body>
            <RecipesRecipeFilters
              :facets="paramSearchFacets"
              @filter-change="queueFilterSearch"
              @quick-filter="handleQuickFilter"
              @sort-change="queueFilterSearch"
            />
          </template>
          <template #footer>
            <button
              type="button"
              class="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-brandg-600 hover:bg-brandg-700 text-white text-sm font-medium transition-colors"
              @click="filtersDrawerOpen = false"
            >
              <UIcon
                v-if="loading || filterSearchPending"
                name="i-lucide-loader-2"
                class="w-4 h-4 animate-spin"
              />
              <span v-if="loading || filterSearchPending">{{ t('recipeWrangler.filters.showResultsLoading') }}</span>
              <span v-else>{{ t('recipeWrangler.filters.showResults', totalResultsDisplay) }}</span>
            </button>
          </template>
        </UDrawer>
      </section>

      <!-- Recipe Grid -->
      <section
        v-if="activeTab === 'search'"
        class="mb-12 sm:mb-16"
        :aria-busy="loading"
      >
        <div class="flex flex-wrap items-center justify-between gap-y-3 mb-6 sm:mb-8">
          <div class="flex items-center gap-3">
            <!-- The title states keep the display face; the prompt, the
                 progress line and the error are messages, so Quicksand, a
                 step smaller to read at the same size. -->
            <h2 class="text-2xl sm:text-3xl text-zinc-900 dark:text-white">
              <span
                v-if="!hasSearchAttempted"
                class="text-xl sm:text-2xl"
              >Search recipes to get started</span>
              <span
                v-else-if="loading"
                class="text-xl sm:text-2xl"
              >Searching...</span>
              <span
                v-else-if="error"
                class="text-xl sm:text-2xl"
              >Error loading recipes</span>
              <span
                v-else-if="!hasUserTriggeredSearch"
                class="font-serif"
              >Explore Recipes</span>
              <span
                v-else
                class="font-serif"
              >Recipe Results</span>
            </h2>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span
              v-if="!loading && !error && hasRecipes"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-200 shadow-sm"
            >
              <UIcon name="i-lucide-list-filter" class="w-3.5 h-3.5 text-brandg-500" />
              <span class="tabular-nums">{{ totalResultsDisplay.toLocaleString() }}</span>
              <span class="text-zinc-400 dark:text-zinc-500">{{ totalResultsDisplay === 1 ? 'result' : 'results' }}</span>
            </span>
            <button
              v-if="recipeStore.compareCount > 0"
              @click="clearCompareSelection"
              :aria-label="t('recipeWrangler.clearCompare')"
              :title="t('recipeWrangler.clearCompare')"
              class="flex items-center gap-2 px-3 py-2 min-h-10 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors text-sm"
            >
              <UIcon name="i-lucide-x" class="w-4 h-4" />
              <span class="hidden sm:inline">{{ t('recipeWrangler.clearCompare') }}</span>
            </button>
            <button
              v-if="recipeStore.compareCount >= 2"
              data-flows="recipes-compare-button"
              @click="navigateToCompare"
              :aria-label="`${t('recipeWrangler.compare')} (${recipeStore.compareCount})`"
              class="flex items-center gap-2 px-4 py-2 min-h-10 rounded-lg bg-brandg-600 dark:bg-brandg-500 text-white hover:bg-brandg-700 dark:hover:bg-brandg-600 transition-colors text-sm font-medium shadow-md"
            >
              <UIcon name="i-lucide-git-compare" class="w-4 h-4" />
              <span class="hidden sm:inline">{{ t('recipeWrangler.compare') }}</span>
              <span class="tabular-nums">({{ recipeStore.compareCount }})</span>
            </button>
            <button
              v-if="recipeStore.favorites.length > 0 || showFavoritesView"
              @click="toggleFavoritesView"
              :class="[
                'flex items-center gap-2 px-3 py-2 min-h-10 rounded-lg border transition-colors text-sm',
                showFavoritesView
                  ? 'bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-700 dark:text-red-300'
                  : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700'
              ]"
            >
              <UIcon
                :name="favoritesViewLoading ? 'i-lucide-loader-2' : 'i-lucide-heart'"
                :class="['w-4 h-4 text-red-500', favoritesViewLoading ? 'animate-spin' : '']"
              />
              <span class="hidden sm:inline">{{ recipeStore.favorites.length }}</span>
            </button>
          </div>
        </div>

        <RecipesSearchSteps
          v-show="!showFavoritesView"
          ref="searchStepsRef"
          :steps="searchSteps"
          :running="loading && searchStreaming"
        />

        <!-- Error State -->
        <div
          v-if="hasSearchAttempted && error"
          role="alert"
          class="p-6 rounded-2xl bg-red-50 dark:bg-red-900/20 text-center"
        >
          <UIcon name="i-lucide-alert-circle" class="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h3 class="text-lg font-semibold text-red-700 dark:text-red-400 mb-2">
            {{ t('recipeWrangler.results.error') }}
          </h3>
          <p class="text-sm text-red-700 dark:text-red-300 mb-4">{{ errorText }}</p>
          <UButton
            v-if="searchError?.retryable !== false"
            @click="performSearch"
            color="primary"
            variant="outline"
          >
            {{ t('recipeWrangler.results.tryAgain') }}
          </UButton>
        </div>

        <!-- Loading State: a streamed search shows its steps above instead -->
        <template v-else-if="hasSearchAttempted && loading && searchStreaming" />
        <div v-else-if="hasSearchAttempted && loading" class="space-y-8">
          <!-- Cooking Animation - Clean, minimal container -->
          <div class="relative py-12 sm:py-16">
            <!-- SVG Cooking Animation Component -->
            <div class="flex items-center justify-center">
              <RecipesCookingAnimation />
            </div>

            <!-- Time estimate - subtle -->
            <div class="text-center mt-6">
              <p class="text-xs text-stone-400 dark:text-stone-500 tracking-wide">
                {{ t('recipeWrangler.loadingHint') }}
              </p>
            </div>
          </div>
        </div>

        <!-- Empty State -->
        <div
          v-else-if="!showFavoritesView && hasSearchAttempted && !hasRecipes"
          class="text-center py-12"
        >
          <UIcon name="i-lucide-search-x" class="w-16 h-16 text-zinc-400 mx-auto mb-4" />
          <h3 class="text-xl font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
            {{ t('recipeWrangler.results.noResults') }}
          </h3>
          <p class="text-zinc-500 dark:text-zinc-400 mb-6">
            {{ t('recipeWrangler.results.noResultsMessage') }}
          </p>
          <p
            v-if="personalizedSearch && householdStore.currentMember"
            class="text-xs text-zinc-400 dark:text-zinc-500 -mt-4 mb-6"
          >
            {{ t('recipeWrangler.results.noResultsPersonalizedHint') }}
          </p>
        </div>

        <!-- Recipe Cards Grid -->
        <div
          v-else-if="showFavoritesView || hasSearchAttempted"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
        >
          <div
            v-for="(recipe, index) in displayedRecipes"
            :key="recipe.recipe_id || recipe.id || `recipe-${index}`"
            :class="[
              'rounded-xl transition-all',
              activeRecipeResultIndex === index
                ? 'ring-2 ring-brandg-500 ring-offset-2 ring-offset-transparent'
                : ''
            ]"
            :data-flows="index === 0 ? 'recipes-first-card' : undefined"
            @click="recordResultClick(recipe, index)"
          >
            <RecipesRecipeCard
              :recipe="recipe"
              :flows-anchor="index === 0"
            />
          </div>
        </div>

        <!-- Pre-search State -->
        <div
          v-else
          class="text-center py-12"
        >
          <UIcon name="i-lucide-search" class="w-16 h-16 text-zinc-400 mx-auto mb-4" />
          <h3 class="text-xl font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
            Start with a query
          </h3>
          <p class="text-zinc-500 dark:text-zinc-400 mb-6">
            Enter a recipe query above to get personalized results.
          </p>
        </div>

        <!-- Pagination -->
        <div v-if="hasSearchAttempted && showPagination && !(loading && searchStreaming)" class="mt-8 sm:mt-12 flex justify-center">
          <nav class="flex items-center gap-2" aria-label="Pagination">
            <!-- Previous Button -->
            <button
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage === 1"
              class="px-3 py-2 min-h-11 min-w-11 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              :aria-label="t('recipeWrangler.previousPage')"
            >
              <UIcon name="i-lucide-chevron-left" class="w-5 h-5" />
            </button>

            <!-- Where we are, for a screen too narrow for the numbers -->
            <span class="sm:hidden px-2 text-sm font-medium text-zinc-600 dark:text-zinc-300 tabular-nums" aria-current="page">
              {{ totalPages > 0 ? t('recipeWrangler.pageOf', { page: currentPage, total: totalPages }) : t('recipeWrangler.pageN', { page: currentPage }) }}
            </span>

            <!-- Page Numbers -->
            <div class="hidden sm:flex items-center gap-1">
              <!-- First page + ellipsis -->
              <template v-if="visiblePages.length && visiblePages[0] > 1">
                <button @click="goToPage(1)" class="px-4 py-2 min-h-11 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors">1</button>
                <span v-if="visiblePages[0] > 2" class="px-2 text-zinc-500">…</span>
              </template>

              <!-- Sliding window -->
              <button
                v-for="page in visiblePages"
                :key="page"
                @click="goToPage(page)"
                :class="[
                  'px-4 py-2 min-h-11 rounded-lg border transition-colors',
                  page === currentPage
                    ? 'border-brandg-500 bg-brandg-500 text-white'
                    : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700'
                ]"
              >
                {{ page }}
              </button>

              <!-- Ellipsis + last page -->
              <template v-if="visiblePages.length && visiblePages[visiblePages.length - 1] < totalPages">
                <span v-if="visiblePages[visiblePages.length - 1] < totalPages - 1" class="px-2 text-zinc-500">…</span>
                <button @click="goToPage(totalPages)" class="px-4 py-2 min-h-11 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors">{{ totalPages }}</button>
              </template>

              <!-- Fallback when count endpoint hasn't resolved yet -->
              <span
                v-if="totalPages === 0 && searchMode === 'params'"
                class="px-4 py-2 rounded-lg border border-brandg-500 bg-brandg-500 text-white font-medium"
              >
                {{ currentPage }}
              </span>
            </div>

            <!-- Next Button -->
            <button
              @click="goToPage(currentPage + 1)"
              :disabled="isLastPage"
              class="px-3 py-2 min-h-11 min-w-11 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              :aria-label="t('recipeWrangler.nextPage')"
            >
              <UIcon name="i-lucide-chevron-right" class="w-5 h-5" />
            </button>
          </nav>
        </div>
      </section>

      <!--
        Phones: the compare call to action pinned to the bottom edge once two
        recipes are ticked, since the header's button has long scrolled away
        by the time the second card is chosen. It stops short of the right
        corner where the floating dock lives, so the two never overlap and
        the dock keeps its usual place on every other width.
      -->
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-4"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition-all duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-4"
      >
        <div
          v-if="showCompareBar"
          data-flows="recipes-compare-bar"
          class="sm:hidden fixed left-4 right-20 bottom-[max(0.75rem,var(--wf-safe-bottom))] z-30 flex items-stretch gap-2 p-2 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur border border-zinc-200 dark:border-zinc-700 shadow-2xl"
        >
          <button
            type="button"
            class="flex-1 min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-brandg-600 hover:bg-brandg-700 text-white text-sm font-medium transition-colors"
            @click="navigateToCompare"
          >
            <UIcon name="i-lucide-git-compare" class="w-4 h-4" />
            <span>{{ t('recipeWrangler.compare') }} <span class="tabular-nums">({{ recipeStore.compareCount }})</span></span>
          </button>
          <button
            type="button"
            :aria-label="t('recipeWrangler.clearCompare')"
            class="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            @click="clearCompareSelection"
          >
            <UIcon name="i-lucide-x" class="w-4 h-4" />
          </button>
        </div>
      </Transition>

      <!-- Categories Section -->
      <section v-if="activeTab === 'search'" class="mb-12 sm:mb-16 bg-gradient-to-br from-brandg-50 to-brandg-100 dark:from-brandg-900/20 dark:to-brandg-800/20 border border-brandg-200 dark:border-brandg-800 rounded-2xl sm:rounded-3xl p-6 sm:p-8 lg:p-12">
        <h2 class="text-2xl sm:text-3xl font-serif mb-6 sm:mb-8 text-zinc-900 dark:text-white">Browse by Category</h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
          <button
            v-for="category in categories"
            :key="category.name"
            @click="browseCategory(category)"
            :disabled="loading"
            class="p-4 sm:p-6 rounded-xl sm:rounded-2xl bg-white/80 dark:bg-zinc-800/80 backdrop-blur-sm border border-zinc-200 dark:border-zinc-700 cursor-pointer hover:bg-white dark:hover:bg-zinc-800 pointer-fine:hover:shadow-lg pointer-fine:hover:-translate-y-1 transition-all duration-300 text-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-brandg-100 dark:bg-brandg-900/50 flex items-center justify-center mb-2 sm:mb-3 mx-auto">
              <UIcon :name="category.icon" class="w-5 h-5 sm:w-6 sm:h-6 text-brandg-600 dark:text-brandg-400" />
            </div>
            <h3 class="font-semibold text-zinc-900 dark:text-white text-xs sm:text-sm">{{ category.name }}</h3>
          </button>
        </div>
      </section>

      <!-- Where the recipes, and the numbers attached to them, come from -->
      <RecipesSourceDataSection v-if="activeTab === 'search'" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { normalizeAllergens } from '~/utils/allergens'
import { DIETARY_GROUP_TO_DIET_TAG } from '~/utils/dietTags'
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { track } from '~/composables/useTelemetry'
import { useActiveRecipeFilters } from '~/components/recipes/RecipeFilters.vue'
import { useRecipes } from '~/composables/useRecipes'
import { useRecipeStore } from '~/stores/recipe'
import { useI18n } from 'vue-i18n'
import { useHouseholdStore } from '~/stores/household'
import recipeApi, { RECIPE_REGIONS, resolveRecipeRegion } from '~/services/recipeApi'
import { formatDishTypeLabel, getDishTypeIcon, normalizeDishTypes } from '~/utils/dishTypes'
import { ANNOTATION_FACETS, humanizeFacet } from '~/utils/facetPresentation'
import { getCostLevel } from '~/utils/costCategory'
import { getSustainabilityLevel } from '~/utils/sustainabilityLevel'
import type {
  PipelineTraceWeightDetail,
  ProfiledIngredientDetail,
  RecipeAutocompleteSuggestion,
  RecipeCostContributor,
  RecipeCostFacet,
  RecipeParamSearchParams,
  RecipeProfileResult,
  RecipeRegion,
  RecipeSearchParams,
  RecipeSearchResult
} from '~/services/recipeApi'

const { t, te } = useI18n()

definePageMeta({
  middleware: ['auth']
})

useHead({
  title: 'RecipeWrangler'
})

useSeoMeta({
  description: computed(() => t('recipeWrangler.subtitle'))
})

// ============================================================================
// Composables & Stores
// ============================================================================
const { recipes, loading, error, searchRecipes, searchRecipesByParams, fetchRecipesByCategory, clearError, hasMore, paramSearchTotal, paramSearchFacets, searchSteps, searchStreaming, searchError } = useRecipes()
const recipeStore = useRecipeStore()
const householdStore = useHouseholdStore()
const { isCompact } = useViewport()
const activeFilters = useActiveRecipeFilters()

// ============================================================================
// State
// ============================================================================
const EXAMPLE_PROMPTS = ['dinner', 'leftovers', 'breakfast'] as const
const errorText = computed(() => {
  if (!searchError.value) return error.value
  const key = `recipeWrangler.searchSteps.errors.${searchError.value.code}`
  return te(key) ? t(key) : t('recipeWrangler.searchSteps.errors.internal')
})
const searchQuery = ref('')
const searchBoxRef = ref<HTMLElement | null>(null)
const autocompleteSuggestions = ref<RecipeAutocompleteSuggestion[]>([])
const autocompleteLoading = ref(false)
const showAutocomplete = ref(false)
const activeAutocompleteIndex = ref(-1)
const activeRecipeResultIndex = ref(-1)
const showFilters = ref(false)
const filtersDrawerOpen = ref(false)
const currentPage = ref(1)
const itemsPerPage = 12
const searchMode = ref<'nl' | 'params'>('nl')
const lastParamSearch = ref<RecipeParamSearchParams | null>(null)
// The question search pages on the server too, so the params that produced
// the current result set have to survive until the next page change.
const lastNlSearch = ref<RecipeSearchParams | null>(null)
const activeTab = ref<'search' | 'analyze'>('search')
const hasSearchAttempted = ref(false)
const showFavoritesView = ref(false)
const favoriteRecipes = ref<RecipeSearchResult[]>([])
const favoritesViewLoading = ref(false)
const hasUserTriggeredSearch = ref(false)
const analysisInput = ref('')
const ANALYSIS_REGIONS = RECIPE_REGIONS
const analysisRegion = ref<typeof ANALYSIS_REGIONS[number]>('EU')
const analysisLoading = ref(false)
const analysisError = ref<string | null>(null)
const analysisResult = ref<RecipeProfileResult | null>(null)
// The region the displayed result was actually profiled under. The picker can
// move ahead of it while a re-run is in flight, so the attribution line reads
// from here and never claims a table the numbers did not come from.
const analysisResultRegion = ref<typeof ANALYSIS_REGIONS[number] | null>(null)
// The same response untouched, for "Improve this recipe" to send back.
const analysisAsReceived = shallowRef<RecipeProfileResult | null>(null)
const showCalculationDetails = ref(false)
const analysisExpandedRow = ref<number | null>(null)
let autocompleteDebounceTimer: ReturnType<typeof setTimeout> | null = null

// The analyzer table's scroll box, measured so an expanded row's detail can
// be capped at exactly the width that is on screen.
const analysisScrollRef = ref<HTMLElement | null>(null)
const { width: analysisScrollWidth } = useElementSize(analysisScrollRef)
const analysisDetailStyle = computed(() =>
  analysisScrollWidth.value > 0 ? { maxWidth: `${analysisScrollWidth.value}px` } : undefined
)

const showCompareBar = computed(() => activeTab.value === 'search' && recipeStore.compareCount >= 2)

// ============================================================================
// Categories
// ============================================================================
const categories = computed(() => [
  { name: t('recipeWrangler.categories.pasta'), icon: 'i-lucide-soup', query: 'pasta' },
  { name: t('recipeWrangler.categories.salad'), icon: 'i-lucide-salad', query: 'salad' },
  { name: t('recipeWrangler.categories.soup'), icon: 'i-lucide-soup', query: 'soup' },
  { name: t('recipeWrangler.categories.breakfast'), icon: 'i-lucide-sunrise', query: 'breakfast' },
  { name: t('recipeWrangler.categories.dessert'), icon: 'i-lucide-cake', query: 'dessert' },
  { name: t('recipeWrangler.categories.snacks'), icon: 'i-lucide-cookie', query: 'snacks' },
  { name: t('recipeWrangler.categories.beverages'), icon: 'i-lucide-coffee', query: 'beverages' },
  { name: t('recipeWrangler.categories.quickMeals'), icon: 'i-lucide-zap', query: 'quick recipes' },
])

// ============================================================================
// Computed
// ============================================================================
const recipesCount = computed(() => recipes.value?.length || 0)

const totalResultsDisplay = computed(() => {
  if (showFavoritesView.value) return favoriteRecipes.value.length
  if (searchMode.value === 'params' && paramSearchTotal.value > 0) return paramSearchTotal.value
  return recipesCount.value
})

const hasRecipes = computed(() => recipesCount.value > 0)

/**
 * Whether the rows on screen are one backend-supplied page.
 *
 * True for `param_search`, and for a question search once we have the params to
 * re-issue it with an offset. Category browsing also runs in 'nl' mode but goes
 * through `fetchRecipesByCategory`, which returns a single unpaged batch — that
 * one still slices locally.
 */
const isServerPaged = computed(() =>
  searchMode.value === 'params' || (searchMode.value === 'nl' && lastNlSearch.value !== null)
)

// Both server-paged modes report a real filtered total, so the page count comes
// from that total. Deriving it from the rows on screen capped a question search
// at a single page of whatever the backend's default happened to be.
const totalPages = computed(() => {
  if (isServerPaged.value) {
    return paramSearchTotal.value > 0 ? Math.ceil(paramSearchTotal.value / itemsPerPage) : 0
  }
  return Math.ceil(recipesCount.value / itemsPerPage)
})

const paginatedRecipes = computed(() => {
  if (!recipes.value) return []
  // Already exactly one page.
  if (isServerPaged.value) return recipes.value
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return recipes.value.slice(start, end)
})

// What the results grid renders: the favorites view when toggled, else the
// current page of search results.
const displayedRecipes = computed(() =>
  showFavoritesView.value ? favoriteRecipes.value : paginatedRecipes.value
)

const visiblePages = computed(() => {
  if (totalPages.value === 0) return []
  const window = 2
  const start = Math.max(1, currentPage.value - window)
  const end = Math.min(totalPages.value, currentPage.value + window)
  const pages = []
  for (let i = start; i <= end; i++) pages.push(i)
  return pages
})

const showPagination = computed(() => {
  if (showFavoritesView.value) return false
  if (!hasRecipes.value) return false
  return totalPages.value > 1 || (isServerPaged.value && (currentPage.value > 1 || hasMore.value))
})

const isLastPage = computed(() => {
  if (totalPages.value > 0) return currentPage.value === totalPages.value
  return !hasMore.value
})

const analysisTotals = computed(() => analysisResult.value?.profiling_totals || {})

const analysisIngredientRows = computed<ProfiledIngredientDetail[]>(() => {
  const fromTrace = analysisResult.value?.pipeline_trace?.profiling?.ingredients
  if (Array.isArray(fromTrace) && fromTrace.length > 0) {
    return fromTrace
  }
  return analysisResult.value?.ingredients || []
})

const analysisWeightDetails = computed<PipelineTraceWeightDetail[]>(() => {
  return analysisResult.value?.pipeline_trace?.weight_calculation?.details || []
})

const toFiniteNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

// --- Footprint and cost of the analysed recipe ------------------------------
// Both ride on the same profile call as the nutrition; they simply had no
// place on this page. The bands come from the detail page's helpers, so an
// unsaved recipe grades exactly as it will once saved.
const analysisSustainabilityPerServing = computed<number | null>(() => {
  const direct = toFiniteNumber(analysisResult.value?.total_sustainability_per_serving)
  if (direct !== null) return direct
  const total = toFiniteNumber(analysisResult.value?.total_sustainability)
  const serves = toFiniteNumber(analysisResult.value?.serves)
  return total !== null && serves !== null && serves > 0 ? total / serves : null
})
const analysisSustainabilityLevel = computed(
  () => getSustainabilityLevel(analysisSustainabilityPerServing.value)
)
const analysisSustainabilityCoveragePct = computed<number | null>(() => {
  const raw = toFiniteNumber(analysisResult.value?.sustainability_coverage)
  return raw === null ? null : Math.round(Math.min(Math.max(raw, 0), 1) * 100)
})
const analysisSustainabilityLowCoverage = computed(
  () => analysisResult.value?.sustainability_low_coverage === true
)

// The facet for the region the result was profiled under, else EU: the
// backend prices every region, and EU is the fallback everywhere else too.
const analysisCostFacet = computed<RecipeCostFacet | null>(() => {
  const facets = analysisResult.value?.cost_profile?.cost_facet
  if (!Array.isArray(facets) || facets.length === 0) return null
  const wanted = analysisResultRegion.value ?? analysisRegion.value
  return facets.find(facet => facet?.region === wanted)
    ?? facets.find(facet => facet?.region === 'EU')
    ?? facets[0]
    ?? null
})
const analysisCostLevel = computed(() => getCostLevel(analysisCostFacet.value?.category))
const analysisCostExplanation = computed<string | null>(() => {
  const raw = analysisCostFacet.value?.explanation
  return typeof raw === 'string' && raw.trim() ? raw : null
})
const analysisHasFootprintOrCost = computed(
  () => analysisSustainabilityLevel.value !== null || analysisCostFacet.value !== null
)

const normalizeIngredientKey = (value: unknown): string => String(value ?? '').trim().toLowerCase()

// Priced ingredients keyed by the name the profile used for them, so a row
// finds its share of the estimate with one lookup rather than a scan.
const analysisCostContributors = computed<Map<string, RecipeCostContributor>>(() => {
  const byName = new Map<string, RecipeCostContributor>()
  for (const contributor of analysisCostFacet.value?.contributors ?? []) {
    const key = normalizeIngredientKey(contributor?.ingredient)
    if (key && !byName.has(key)) byName.set(key, contributor)
  }
  return byName
})
const costContributorFor = (row: ProfiledIngredientDetail): RecipeCostContributor | null =>
  analysisCostContributors.value.get(normalizeIngredientKey(row.name ?? row.ingredient)) ?? null

// --- How each ingredient was matched ----------------------------------------
// Similarity reads on the detail page's ramp: 85% and up is a confident hit.
const similarityPct = (value: unknown): number | null => {
  const n = toFiniteNumber(value)
  return n === null ? null : Math.round(Math.min(Math.max(n, 0), 1) * 100)
}
const similarityClass = (value: unknown): string => {
  const n = toFiniteNumber(value)
  if (n === null) return 'text-zinc-500 dark:text-zinc-400'
  if (n >= 0.85) return 'text-brandg-600 dark:text-brandg-400'
  if (n >= 0.6) return 'text-amber-600 dark:text-amber-400'
  return 'text-red-600 dark:text-red-400'
}
// Each matcher grades its hit with a word. The two vocabularies overlap but
// are not the same; a word this page does not know is shown as it came
// rather than dropped, so a new grade upstream is never silently hidden.
const MATCH_CONFIDENCE_KEYS = new Set(['curated', 'exact', 'alias', 'override', 'strong', 'weak', 'none'])
const SURE_MATCH_CONFIDENCE = new Set(['curated', 'exact', 'alias', 'override', 'strong'])
const matchConfidenceKey = (value: unknown): string => String(value ?? '').trim().toLowerCase()
const confidenceLabel = (value: unknown): string | null => {
  const key = matchConfidenceKey(value)
  if (!key) return null
  return MATCH_CONFIDENCE_KEYS.has(key)
    ? t(`recipeWrangler.analyzer.matches.confidence.${key}`)
    : key
}
const confidenceClass = (value: unknown): string => {
  const key = matchConfidenceKey(value)
  if (SURE_MATCH_CONFIDENCE.has(key))
    return 'bg-brandg-50 dark:bg-brandg-900/30 text-brandg-700 dark:text-brandg-300 border-brandg-200 dark:border-brandg-700'
  if (key === 'weak')
    return 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-700'
  return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
}

const matchedWeightCount = computed(
  () => analysisResult.value?.pipeline_trace?.weight_calculation?.matched_count || 0
)
const unmatchedWeightCount = computed(
  () => analysisResult.value?.pipeline_trace?.weight_calculation?.unmatched_count || 0
)

/**
 * Model-suggested facets on the analysis, in the detail page's shape.
 *
 * `POST /recipes/profile` returns them under the index field names
 * (`course_types`, `cuisines`, `flavor_profiles`, `moods`) and omits the keys
 * entirely when the request skipped annotation, so a missing facet means
 * "not asked" and an empty array means "the model abstained". Both render as
 * nothing; only `annotations_warning` marks a call that failed.
 */
const readAnalysisFacet = (key: string): string[] => {
  const raw = (analysisResult.value as Record<string, unknown> | null)?.[key]
  return Array.isArray(raw)
    ? raw.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    : []
}

const analysisCourseChips = computed(() =>
  normalizeDishTypes(readAnalysisFacet('course_types')).map(value => ({
    value,
    label: formatDishTypeLabel(value),
    icon: getDishTypeIcon(value)
  }))
)

// Driven off `ANNOTATION_FACETS`, like the detail page, so the analyzer cannot
// label or decorate a value differently from the card it will become.
const analysisAnnotationGroups = computed(() =>
  ANNOTATION_FACETS.map(facet => ({
    key: facet.key,
    title: t(`recipeWrangler.analyzer.facets.${facet.key}`),
    icon: facet.icon,
    chips: readAnalysisFacet(facet.key).map(value => ({
      value,
      label: humanizeFacet(value),
      emoji: facet.emojis[value] ?? ''
    }))
  })).filter(group => group.chips.length > 0)
)

const analysisHasAnnotations = computed(
  () => analysisCourseChips.value.length > 0 || analysisAnnotationGroups.value.length > 0
)

/** Confidence as a whole percentage, or null when the model gave none. */
const analysisAnnotationConfidence = computed<number | null>(() => {
  const raw = analysisResult.value?.annotation_confidence
  if (typeof raw !== 'number' || Number.isNaN(raw)) return null
  return Math.round(Math.min(Math.max(raw, 0), 1) * 100)
})

const analysisAnnotationWarning = computed<string | null>(() => {
  const raw = analysisResult.value?.annotations_warning
  return typeof raw === 'string' && raw.trim() ? raw : null
})

const lookupTotal = (metricParts: string[]): number => {
  const entries = Object.entries(analysisTotals.value)
  for (const [key, value] of entries) {
    if (!metricParts.every((part) => key.includes(part))) continue
    if (typeof value !== 'number') continue
    return value
  }
  return 0
}

const analyzedCalories = computed(() => formatNumber(lookupTotal(['energy_kcal', 'per_serving'])))
const analyzedProtein = computed(() => formatNumber(lookupTotal(['protein_g', 'per_serving'])))
const analyzedCarbs = computed(() => formatNumber(lookupTotal(['carbohydrate_g', 'per_serving'])))
const analyzedFat = computed(() => formatNumber(lookupTotal(['fat_g', 'per_serving'])))
const nutriScoreRaw = computed(
  () => analysisResult.value?.nutri_score?.nutri_score || null
)
const nutriScoreGrade = computed(() => {
  if (!nutriScoreRaw.value) return 'N/A'
  return String(nutriScoreRaw.value).replace('Nutriscore_', '')
})
const nutriScoreColor = computed(
  () => analysisResult.value?.nutri_score_color || analysisResult.value?.nutri_score?.color || ''
)
const analysisNutritionSource = computed(() => String(
  analysisResult.value?.nutrition_source ||
  analysisResult.value?.pipeline_trace?.profiling?.source ||
  analysisResult.value?.source_nutrition ||
  ''
).toLowerCase())
// Which composition table backs the displayed profile, keyed by region so a
// switch shows its own attribution instead of inheriting a neighbour's.
const COMPOSITION_TABLES: Record<RecipeRegion, { label: string, url: string }> = {
  IE: {
    label: 'Irish Food Composition Table',
    url: 'https://irp-cdn.multiscreensite.com/46a7ad27/files/uploaded/Irish-Food-Portion-Sizes-Database.pdf'
  },
  HU: {
    label: 'Hungarian Food Composition Table',
    url: 'https://www.oeti.hu/'
  },
  SI: {
    label: 'Slovenian Food Composition Table',
    url: 'https://opkp.si/'
  },
  EU: {
    label: 'EU Food Composition Table',
    url: 'https://www.eurofir.org/food-information/food-composition-databases/'
  }
}
const compositionTable = computed(
  () => COMPOSITION_TABLES[analysisResultRegion.value ?? analysisRegion.value]
)
const nutritionSourceUrl = computed(() => {
  return analysisNutritionSource.value.includes('usda')
    ? 'https://fdc.nal.usda.gov/'
    : compositionTable.value.url
})
const nutritionSourceLabel = computed(() => {
  return analysisNutritionSource.value.includes('usda')
    ? 'USDA FoodData Central'
    : compositionTable.value.label
})

const nutriScoreBadgeClass = computed(() => {
  const color = String(nutriScoreColor.value || '').toLowerCase()
  if (color.includes('dark green')) {
    return 'px-2 py-1 rounded-full text-xs font-semibold bg-green-800 text-white'
  }
  if (color.includes('green')) {
    return 'px-2 py-1 rounded-full text-xs font-semibold bg-green-600 text-white'
  }
  if (color.includes('yellow')) {
    return 'px-2 py-1 rounded-full text-xs font-semibold bg-yellow-400 text-zinc-900'
  }
  if (color.includes('orange')) {
    return 'px-2 py-1 rounded-full text-xs font-semibold bg-orange-500 text-white'
  }
  return 'px-2 py-1 rounded-full text-xs font-semibold bg-zinc-300 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100'
})

// ============================================================================
// Methods
// ============================================================================

const clearAutocomplete = () => {
  autocompleteSuggestions.value = []
  showAutocomplete.value = false
  activeAutocompleteIndex.value = -1
}

const fetchAutocompleteSuggestions = async (query: string) => {
  const normalizedQuery = query.trim()
  if (normalizedQuery.length < 2) {
    clearAutocomplete()
    return
  }

  autocompleteLoading.value = true
  try {
    const suggestions = await recipeApi.autocompleteRecipes(normalizedQuery, 8)
    if (searchQuery.value.trim() !== normalizedQuery) return
    autocompleteSuggestions.value = suggestions
    activeAutocompleteIndex.value = -1
    showAutocomplete.value = suggestions.length > 0
  } catch {
    clearAutocomplete()
  } finally {
    autocompleteLoading.value = false
  }
}

const handleSearchInput = () => {
  const query = searchQuery.value.trim()
  activeRecipeResultIndex.value = -1
  if (autocompleteDebounceTimer) {
    clearTimeout(autocompleteDebounceTimer)
    autocompleteDebounceTimer = null
  }
  if (query.length < 2) {
    clearAutocomplete()
    return
  }

  autocompleteDebounceTimer = setTimeout(() => {
    void fetchAutocompleteSuggestions(query)
  }, 220)
}

const resolveRecipeIdentifier = (recipe: Pick<RecipeSearchResult, 'recipe_id' | 'id'> | null | undefined) => {
  const recipeId = typeof recipe?.recipe_id === 'string' ? recipe.recipe_id.trim() : ''
  if (recipeId) {
    return recipeId
  }

  return typeof recipe?.id === 'string' ? recipe.id.trim() : ''
}

/**
 * A result the user chose, and where it sat when they chose it.
 *
 * Rank is counted across the whole result set rather than the page on screen:
 * folding every page's top row into "position 1" would erase precisely the
 * drop-off the search funnel exists to show. The favourites view is a saved
 * list, not a result set, so it reports nothing.
 */
const recordResultClick = (recipe: RecipeSearchResult | null | undefined, index: number) => {
  if (showFavoritesView.value || index < 0) return
  const recipeId = resolveRecipeIdentifier(recipe)
  if (!recipeId) return
  track('recipe.result_click', {
    recipe_id: recipeId,
    position: (currentPage.value - 1) * itemsPerPage + index + 1
  }, 'recipewrangler')
}

const openRecipeResult = async (recipe: RecipeSearchResult | null | undefined) => {
  const recipeId = resolveRecipeIdentifier(recipe)
  if (!recipeId) {
    return
  }

  clearAutocomplete()
  activeRecipeResultIndex.value = -1
  await navigateTo(`/recipe-wrangler/${encodeURIComponent(recipeId)}`)
}

const selectSuggestion = async (suggestion: RecipeAutocompleteSuggestion) => {
  searchQuery.value = suggestion.title
  clearAutocomplete()

  if (suggestion.recipe_id) {
    await navigateTo(`/recipe-wrangler/${encodeURIComponent(suggestion.recipe_id)}`)
    return
  }

  await performSearch({ openFirstResult: true })
}

const handleClickOutsideSearch = (event: MouseEvent) => {
  const target = event.target as Node | null
  if (!target) return
  if (searchBoxRef.value && !searchBoxRef.value.contains(target)) {
    showAutocomplete.value = false
  }
}

const handleSearchArrowDown = () => {
  if (showAutocomplete.value && autocompleteSuggestions.value.length > 0) {
    activeAutocompleteIndex.value = activeAutocompleteIndex.value < autocompleteSuggestions.value.length - 1
      ? activeAutocompleteIndex.value + 1
      : 0
    return
  }

  if (displayedRecipes.value.length > 0) {
    activeRecipeResultIndex.value = activeRecipeResultIndex.value < displayedRecipes.value.length - 1
      ? activeRecipeResultIndex.value + 1
      : 0
  }
}

const handleSearchArrowUp = () => {
  if (showAutocomplete.value && autocompleteSuggestions.value.length > 0) {
    activeAutocompleteIndex.value = activeAutocompleteIndex.value > 0
      ? activeAutocompleteIndex.value - 1
      : autocompleteSuggestions.value.length - 1
    return
  }

  if (displayedRecipes.value.length > 0) {
    activeRecipeResultIndex.value = activeRecipeResultIndex.value > 0
      ? activeRecipeResultIndex.value - 1
      : displayedRecipes.value.length - 1
  }
}

const handleSearchEnter = () => {
  if (showAutocomplete.value && autocompleteSuggestions.value.length > 0) {
    // Only visit a suggestion the user explicitly highlighted with the
    // arrow keys. A plain Enter while the dropdown is merely open submits
    // the typed query to the NL search instead of hijacking it.
    if (activeAutocompleteIndex.value >= 0) {
      const nextSuggestion = autocompleteSuggestions.value[activeAutocompleteIndex.value]
      if (nextSuggestion) {
        void selectSuggestion(nextSuggestion)
        return
      }
    }
    void performSearch()
    return
  }

  const nextRecipe = displayedRecipes.value[activeRecipeResultIndex.value]
  if (nextRecipe) {
    recordResultClick(nextRecipe, activeRecipeResultIndex.value)
    void openRecipeResult(nextRecipe)
    return
  }

  void performSearch()
}

/**
 * Analyze free-form recipe text with the profiling pipeline.
 */
const runRecipeAnalysis = async () => {
  if (activeTab.value !== 'analyze') return
  if (!analysisInput.value.trim()) return
  analysisLoading.value = true
  analysisError.value = null
  showCalculationDetails.value = false

  try {
    const region = analysisRegion.value
    const result = await recipeApi.analyzeRecipe(analysisInput.value.trim(), region)
    analysisAsReceived.value = JSON.parse(JSON.stringify(result)) as RecipeProfileResult
    analysisResult.value = result
    analysisResultRegion.value = region
  } catch (err: unknown) {
    const e = err as { data?: { detail?: string }; message?: string }
    const detail = e?.data?.detail || e?.message || 'Failed to analyze recipe'
    analysisError.value = String(detail)
    analysisResult.value = null
    analysisResultRegion.value = null
  } finally {
    analysisLoading.value = false
  }
}

/**
 * Switch composition table. A result already on screen was computed against the
 * old table, so the numbers are re-derived rather than left to contradict the
 * region now highlighted in the picker.
 */
const changeAnalysisRegion = async (region: typeof ANALYSIS_REGIONS[number]) => {
  if (region === analysisRegion.value || analysisLoading.value) return
  analysisRegion.value = region
  if (!analysisResult.value) return
  await runRecipeAnalysis()
}

const formatNumber = (value: unknown): string => {
  if (value === null || value === undefined) return '0'
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return '0'
  return n.toFixed(2)
}

const getWeightSourceLabel = (matchType?: string | null): string => {
  const normalized = String(matchType || '').toLowerCase()
  if (!normalized) return 'N/A'
  if (normalized.includes('direct') || normalized.includes('portion')) return 'USDA portion table'
  if (normalized.includes('embedding')) return 'USDA embedding match'
  if (normalized.includes('llm')) return 'AI Generated (LLM)'
  if (normalized.includes('density')) return 'Density fallback'
  return matchType || 'N/A'
}

const getMatchSourceIcon = (matchType?: string | null): string => {
  const normalized = String(matchType || '').toLowerCase()
  if (normalized.includes('direct') || normalized.includes('portion')) return 'i-lucide-database'
  if (normalized.includes('embedding')) return 'i-lucide-sparkles'
  if (normalized.includes('llm')) return 'i-lucide-bot'
  if (normalized.includes('density')) return 'i-lucide-flask-conical'
  return 'i-lucide-circle-help'
}

const getMatchSourceStyle = (matchType?: string | null): string => {
  const normalized = String(matchType || '').toLowerCase()
  if (normalized.includes('direct') || normalized.includes('portion'))
    return 'bg-brandg-50 dark:bg-brandg-900/30 text-brandg-700 dark:text-brandg-300 border-brandg-200 dark:border-brandg-700'
  if (normalized.includes('embedding'))
    return 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700'
  if (normalized.includes('llm'))
    return 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700'
  if (normalized.includes('density'))
    return 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-700'
  return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
}

/**
 * Search recipes with natural language query
 */
// --- Personalized search -----------------------------------------------
// When enabled, NL searches carry constraints derived from the selected
// member's profile: allergies become hard excludes, while dietary groups
// and liked ingredients become soft ranking boosts (never hard filters —
// tag coverage in the index is too sparse for that). Toggled via the
// "Personalized" chip; persisted per browser.
const personalizedSearch = ref(true)
if (import.meta.client) {
  personalizedSearch.value = localStorage.getItem('recipe-personalized-search') !== 'off'
}

const togglePersonalizedSearch = async () => {
  personalizedSearch.value = !personalizedSearch.value
  if (import.meta.client) {
    localStorage.setItem('recipe-personalized-search', personalizedSearch.value ? 'on' : 'off')
  }
  // The chip used to flip a flag and nothing else: the results on screen
  // stayed as they were until the next typed question, which read as a
  // button that does nothing. Re-run whatever is showing — the question, or
  // the filtered browse — with the new setting.
  await handleFilterChange()
}


const memberProfileCache = ref<{ memberId: string, profile: Record<string, unknown> } | null>(null)

interface SearchPersonalization {
  allergens?: string[]
  dietTags?: string[]
  /** `nutritional_preferences.food_likes`: soft ranking boosts. */
  preferredIngredients?: string[]
  /** `nutritional_preferences.food_dislikes`: hard excludes, as the planner treats them. */
  excludeIngredients?: string[]
  region?: string
}

const buildSearchPersonalization = async (): Promise<SearchPersonalization> => {
  if (!personalizedSearch.value) return {}
  const memberId = householdStore.currentMember?.id
  if (!memberId) return {}
  try {
    if (memberProfileCache.value?.memberId !== memberId) {
      const profile = await householdStore.getMemberProfile(memberId)
      memberProfileCache.value = { memberId, profile: profile || {} }
    }
    const profile = memberProfileCache.value?.profile as Record<string, unknown>
    if (!profile) return {}

    // Folded through the vocabulary: a profile written before the gateway
    // canonicalised `dairy`/`nuts`/`shellfish` would otherwise be sent as is
    // and exclude nothing, which is worse than no personalisation at all.
    const allergens = normalizeAllergens(Array.isArray(profile.allergies) ? profile.allergies : [])

    const dietTags = [...new Set(
      (Array.isArray(profile.dietary_groups) ? profile.dietary_groups : [])
        .map(group => DIETARY_GROUP_TO_DIET_TAG[String(group || '').trim()])
        .filter((tag): tag is string => Boolean(tag))
    )]

    // Likes and dislikes live in `nutritional_preferences.food_likes` and
    // `.food_dislikes`, which is what the profile page and the preferences
    // wizard write. This used to read `.dietary_preferences`, a key nothing
    // ever wrote, so a profile full of likes personalised nothing.
    const nutritionalPreferences = (profile.nutritional_preferences ?? {}) as Record<string, unknown>
    const foodNames = (value: unknown): string[] => [...new Set(
      (Array.isArray(value) ? value : [])
        .map(item => String(item || '').trim().toLowerCase())
        .filter(Boolean)
    )]
    const preferredIngredients = foodNames(nutritionalPreferences.food_likes)
    const excludeIngredients = foodNames(nutritionalPreferences.food_dislikes)

    const region = String(householdStore.currentHousehold?.region || '').trim().toUpperCase()
    return {
      allergens,
      dietTags,
      preferredIngredients: preferredIngredients.slice(0, 10),
      excludeIngredients,
      region: resolveRecipeRegion(region)
    }
  } catch (err) {
    console.warn('Personalized search: profile unavailable, searching unpersonalized', err)
    return {}
  }
}

/**
 * The member's profile applied to a parameter search, the same way the question
 * path applies it: allergies and disliked foods are hard excludes and dietary
 * groups are hard filters, each unioned with what the sidebar already asks
 * for; liked foods are soft boosts. Region has no field on this path. Off, or
 * without a member, the params pass through untouched.
 */
const withParamPersonalization = async (params: RecipeParamSearchParams): Promise<RecipeParamSearchParams> => {
  const personalization = await buildSearchPersonalization()
  const excludeAllergens = [...new Set([...(params.exclude_allergens || []), ...(personalization.allergens || [])])]
  const dietTags = [...new Set([...(params.diet_tags || []), ...(personalization.dietTags || [])])]
  const excludeIngredients = [...new Set([...(params.exclude_ingredients || []), ...(personalization.excludeIngredients || [])])]
  const preferredIngredients = personalization.preferredIngredients || []
  return {
    ...params,
    exclude_allergens: excludeAllergens.length > 0 ? excludeAllergens : undefined,
    diet_tags: dietTags.length > 0 ? dietTags : undefined,
    exclude_ingredients: excludeIngredients.length > 0 ? excludeIngredients : undefined,
    preferred_ingredients: preferredIngredients.length > 0 ? preferredIngredients : undefined
  }
}

const performSearch = async (options: { openFirstResult?: boolean } = {}) => {
  if (!searchQuery.value || searchQuery.value.trim() === '') return
  clearAutocomplete()
  hasUserTriggeredSearch.value = true
  hasSearchAttempted.value = true
  activeRecipeResultIndex.value = -1

  try {
    clearError()
    resetPagination()
    searchMode.value = 'nl'
    lastParamSearch.value = null
    const personalization = await buildSearchPersonalization()
    const excludeAllergens = [...new Set([
      ...recipeStore.excludedAllergens,
      ...(personalization.allergens || [])
    ])]

    // The sidebar selections go out with the question. `buildFilterParams`
    // supplies them, minus the two fields the question path owns itself:
    // `diet_tags` here are the member's profile groups used as soft boosts, and
    // `sort_by` is decided by relevance rather than by the sort control.
    const {
      diet_tags: sidebarDietTags,
      sort_by: _sortBy,
      exclude_allergens: _sidebarAllergens,
      ...facetFilters
    } = buildFilterParams()

    // The member's profile diet joins the sidebar's on the HARD filter, not on
    // the soft `diet_tags` boost it used to ride. Someone who has told us they
    // are vegan is not expressing a preference to be ranked against — the
    // Round 2 evaluators were shown chicken and yoghurt for a vegan profile,
    // and a neutral query like "creamy pasta dinner" came back 5/8 meat.
    // Ticking the same diet in the sidebar always filtered properly, so the
    // profile was the weaker signal of the two, which is backwards.
    //
    // Union rather than either/or: vegan on the profile and gluten-free on the
    // chip means both, which is what `require_diet_tags` already does with the
    // diet the question itself stated.
    const requiredDietTags = [...new Set([
      ...(sidebarDietTags || []),
      ...(personalization.dietTags || [])
    ])]

    const nlParams: RecipeSearchParams = {
      question: searchQuery.value,
      ...facetFilters,
      require_diet_tags: requiredDietTags.length > 0 ? requiredDietTags : undefined,
      exclude_allergens: excludeAllergens.length > 0 ? excludeAllergens : undefined,
      preferred_ingredients: personalization.preferredIngredients?.length ? personalization.preferredIngredients : undefined,
      exclude_ingredients: personalization.excludeIngredients?.length ? personalization.excludeIngredients : undefined,
      region: personalization.region
    }
    lastNlSearch.value = nlParams

    const found = await searchRecipes({ ...nlParams, limit: itemsPerPage, offset: 0 }, false)
    // A newer search has taken over.
    if (!found) return

    recipeStore.addSearchQuery(searchQuery.value)

    if (options.openFirstResult) {
      const normalizedQuery = searchQuery.value.trim().toLowerCase()
      const exactMatch = recipes.value.find(recipe => recipe.title.trim().toLowerCase() === normalizedQuery)
      const nextRecipe = exactMatch || recipes.value[0]
      if (nextRecipe) {
        await openRecipeResult(nextRecipe)
      }
    }
  } catch (err) {
    console.error('Search failed:', err)
  }
}

/**
 * Reset to first page
 */
const resetPagination = () => {
  currentPage.value = 1
  activeRecipeResultIndex.value = -1
}

/**
 * Load the favorited recipes as cards via the batch details endpoint,
 * preserving the store's favorites order.
 */
const loadFavoriteRecipes = async () => {
  favoritesViewLoading.value = true
  try {
    const detailsById = await recipeApi.getRecipeDetailsBatch(recipeStore.favorites)
    favoriteRecipes.value = recipeStore.favorites
      .map(recipeId => detailsById[recipeId])
      .filter((card): card is NonNullable<typeof card> => Boolean(card))
      .map(card => ({
        recipe_id: card.recipe_id,
        title: card.title || t('recipeWrangler.recipe.untitled'),
        image_url: card.image_url ?? null,
        duration: card.duration ?? null,
        dish_types: card.dish_types ?? []
      }))
  } catch (e) {
    console.error('[RecipeWrangler] Failed to load favorite recipes:', e)
    favoriteRecipes.value = []
  } finally {
    favoritesViewLoading.value = false
  }
}

/**
 * Toggle between search results and the favorites view
 */
const toggleFavoritesView = async () => {
  showFavoritesView.value = !showFavoritesView.value
  activeRecipeResultIndex.value = -1
  if (showFavoritesView.value) {
    await loadFavoriteRecipes()
  }
}

// Un-favoriting from within the favorites view removes the card immediately;
// leaving the view with zero favorites falls back to the results grid.
watch(() => [...recipeStore.favorites], (ids) => {
  if (!showFavoritesView.value) return
  favoriteRecipes.value = favoriteRecipes.value.filter(
    recipe => recipe.recipe_id && ids.includes(recipe.recipe_id)
  )
  if (ids.length === 0) showFavoritesView.value = false
})

/**
 * Change page — for param_search mode re-fetches from server with offset
 */
const goToPage = async (page: number) => {
  currentPage.value = page
  activeRecipeResultIndex.value = -1

  const offset = (page - 1) * itemsPerPage

  if (searchMode.value === 'params' && lastParamSearch.value) {
    await searchRecipesByParams({ ...lastParamSearch.value, limit: itemsPerPage, offset }, false)
    return
  }

  // The question path takes an offset as well, so a text search pages against
  // the backend rather than slicing whatever the first response happened to
  // contain — which was one page of 10, whatever the match count.
  if (searchMode.value === 'nl' && lastNlSearch.value) {
    await searchRecipes({ ...lastNlSearch.value, limit: itemsPerPage, offset }, false)
  }
}

/**
 * Browse recipes by category
 */
const browseCategory = async (category: { name: string; query: string }) => {
  hasUserTriggeredSearch.value = true
  hasSearchAttempted.value = true
  try {
    clearError()
    resetPagination()
    searchMode.value = 'nl'
    lastParamSearch.value = null
    lastNlSearch.value = null
    searchQuery.value = category.query
    const excludeAllergens = recipeStore.excludedAllergens

    await fetchRecipesByCategory(
      category.query,
      excludeAllergens.length > 0 ? excludeAllergens : undefined,
      false
    )
  } catch (err) {
    console.error('Failed to load category:', err)
  }
}

/**
 * Handle filter changes
 */
/**
 * The filter half of a param_search payload, read from the store.
 *
 * Both call sites (initial load and re-filter) need exactly this, and they had
 * already drifted apart once. Every filter must appear here or it silently
 * stops reaching the API — which is how the annotation facets can be selected
 * in the UI and have no effect on results.
 *
 * Empty arrays become `undefined` rather than `[]`: the backend treats an empty
 * list as "no constraint", but sending it still widens the request body and
 * shows up in logs as a filter that was applied.
 */
const buildFilterParams = () => {
  // Generic so a closed-vocabulary selection keeps its element type. Typed as
  // `string[]` this widened `RecipeSource[]` to `string[]` on the way out, and
  // every caller then failed to assign the result back to a search-params type.
  const omitEmpty = <T extends string>(values: T[]) => (values.length > 0 ? values : undefined)
  return {
    exclude_allergens: omitEmpty(recipeStore.excludedAllergens),
    sources: omitEmpty(recipeStore.selectedSources),
    dish_types: omitEmpty(recipeStore.selectedDishTypes),
    diet_tags: omitEmpty(recipeStore.selectedDietTags),
    cuisines: omitEmpty(recipeStore.selectedCuisines),
    moods: omitEmpty(recipeStore.selectedMoods),
    flavor_profiles: omitEmpty(recipeStore.selectedFlavorProfiles),
    food_groups: omitEmpty(recipeStore.selectedFoodGroups),
    sort_by: recipeStore.sortBy ?? undefined
  }
}

const handleFilterChange = async () => {
  resetPagination()
  if (searchQuery.value) {
    await performSearch()
  } else {
    const updatedParams = await withParamPersonalization({
      ...(lastParamSearch.value ?? {}),
      ...buildFilterParams(),
      offset: 0
    })
    searchMode.value = 'params'
    lastParamSearch.value = updatedParams
    await searchRecipesByParams(updatedParams, false)
  }
}

/**
 * Handle quick filter selection
 */
const handleQuickFilter = async (filterType: string) => {
  hasUserTriggeredSearch.value = true
  hasSearchAttempted.value = true
  try {
    clearError()
    resetPagination()
    const excludeAllergens = recipeStore.excludedAllergens

    let query = ''
    switch (filterType) {
      case 'quick':
        query = 'quick recipes under 30 minutes'
        break
      case 'healthy':
        query = 'healthy nutritious recipes'
        break
      case 'vegetarian':
        query = 'vegetarian recipes'
        break
      case 'vegan':
        query = 'vegan recipes'
        break
      case 'low-calorie':
        query = 'low calorie recipes'
        break
      case 'low-fat':
        query = 'low fat recipes'
        break
      case 'high-fibre':
        query = 'high fibre recipes'
        break
      case 'high-protein':
        query = 'high protein recipes'
        break
      default:
        return
    }

    searchQuery.value = query
    searchMode.value = 'nl'
    lastParamSearch.value = null
    const personalization = await buildSearchPersonalization()
    const mergedAllergens = [...new Set([
      ...excludeAllergens,
      ...(personalization.allergens || [])
    ])]
    const quickParams: RecipeSearchParams = {
      question: query,
      exclude_allergens: mergedAllergens.length > 0 ? mergedAllergens : undefined,
      // Same as the main search above: a profile diet is a requirement here.
      require_diet_tags: personalization.dietTags?.length ? personalization.dietTags : undefined,
      preferred_ingredients: personalization.preferredIngredients?.length ? personalization.preferredIngredients : undefined,
      exclude_ingredients: personalization.excludeIngredients?.length ? personalization.excludeIngredients : undefined,
      region: personalization.region
    }
    lastNlSearch.value = quickParams
    await searchRecipes({ ...quickParams, limit: itemsPerPage, offset: 0 }, false)
  } catch (err) {
    console.error('Quick filter failed:', err)
  }
}

/**
 * Navigate to comparison page
 */
const navigateToCompare = () => {
  const ids = recipeStore.compareList
    .map(id => String(id || '').trim())
    .filter(Boolean)
    .slice(0, 4)

  navigateTo({
    path: '/recipe-wrangler/compare',
    query: ids.length > 0 ? { ids } : undefined
  })
}

const clearCompareSelection = () => {
  recipeStore.clearCompareList()
}

// ============================================================================
// Filters: inline panel on a desktop, bottom sheet below lg
// ============================================================================
const openFilters = () => {
  if (isCompact.value) {
    filtersDrawerOpen.value = true
  } else {
    showFilters.value = !showFilters.value
  }
}

// While the sheet is open every chip still re-runs the search, but through
// a short debounce so a run of taps costs one request. Whatever is pending
// when the sheet closes, by the footer button, the overlay or a swipe, runs
// straight away so the results behind it are never stale.
const FILTER_SEARCH_DELAY_MS = 400
const filterSearchPending = ref(false)
let filterSearchTimer: ReturnType<typeof setTimeout> | null = null

const flushFilterSearch = async () => {
  if (filterSearchTimer) {
    clearTimeout(filterSearchTimer)
    filterSearchTimer = null
  }
  if (!filterSearchPending.value) return
  filterSearchPending.value = false
  await handleFilterChange()
}

const queueFilterSearch = () => {
  filterSearchPending.value = true
  if (filterSearchTimer) clearTimeout(filterSearchTimer)
  filterSearchTimer = setTimeout(() => {
    void flushFilterSearch()
  }, FILTER_SEARCH_DELAY_MS)
}

watch(filtersDrawerOpen, (open) => {
  if (!open) void flushFilterSearch()
})

watch(() => displayedRecipes.value.length, (nextLength) => {
  if (nextLength === 0) {
    activeRecipeResultIndex.value = -1
    return
  }

  if (activeRecipeResultIndex.value >= nextLength) {
    activeRecipeResultIndex.value = nextLength - 1
  }
})

// On a phone the steps start below the fold, under the search box and filters.
const searchStepsRef = ref<{ $el: HTMLElement } | null>(null)
watch(() => loading.value && searchStreaming.value, (running) => {
  if (!running || !isCompact.value || filtersDrawerOpen.value) return
  searchStepsRef.value?.$el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}, { flush: 'post' })

// ============================================================================
// Lifecycle
// ============================================================================
onMounted(async () => {
  if (import.meta.client) {
    document.addEventListener('click', handleClickOutsideSearch)
  }

  // Initialize stores. The household is awaited rather than left to load in
  // the background: the landing fetch below reads the selected member's
  // allergies and diet, and before this only the second page respected them.
  recipeStore.initialize()
  try {
    await householdStore.initialize()
    const userRegion = String(householdStore.currentHousehold?.region || '').trim().toUpperCase()
    if ((ANALYSIS_REGIONS as readonly string[]).includes(userRegion)) {
      analysisRegion.value = userRegion as typeof ANALYSIS_REGIONS[number]
    }
  } catch (err) {
    console.error('Failed to load household region:', err)
  }

  // Load an initial set of recipes on page open using param_search (supports server-side pagination).
  hasUserTriggeredSearch.value = false
  hasSearchAttempted.value = true
  try {
    clearError()
    resetPagination()
    const initialParams = await withParamPersonalization({
      ...buildFilterParams(),
      limit: itemsPerPage,
      offset: 0
    })
    // The person may have searched while the household was loading.
    if (hasUserTriggeredSearch.value) return
    searchMode.value = 'params'
    lastParamSearch.value = initialParams
    await searchRecipesByParams(initialParams, false)
  } catch (err) {
    console.error('Failed to load initial random recipes:', err)
  }
})

onBeforeUnmount(() => {
  if (autocompleteDebounceTimer) {
    clearTimeout(autocompleteDebounceTimer)
    autocompleteDebounceTimer = null
  }
  if (filterSearchTimer) {
    clearTimeout(filterSearchTimer)
    filterSearchTimer = null
  }
  if (import.meta.client) {
    document.removeEventListener('click', handleClickOutsideSearch)
  }
})
</script>
