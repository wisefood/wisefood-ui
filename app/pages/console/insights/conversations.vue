<template>
  <UPage class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <UBreadcrumb
      :items="breadcrumbItems"
      class="mb-4"
    />
    <ConsoleInsightsNav
      :loaded-at="loadedAt"
      :refreshing="busy"
      @refresh="reload"
    />
    <UPageHeader
      title="FoodChat conversations"
      description="Every conversation in the period: how it went, what was said, and a file to take away."
      :ui="{ root: 'relative py-8 border-b-0' }"
    >
      <template #links>
        <ConsoleInsightsRangeControl v-model="range" />
      </template>
    </UPageHeader>

    <UPageBody>
      <div class="space-y-4">
        <!-- The period in six numbers, of the conversations the filters leave. -->
        <UCard
          v-if="list"
          :ui="{ body: 'p-4' }"
          class="border border-gray-200/70 dark:border-white/10"
        >
          <dl class="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <div
              v-for="figure in figures"
              :key="figure.label"
            >
              <dt class="text-gray-500 dark:text-gray-400">
                {{ figure.label }}
              </dt>
              <dd
                class="mt-1 text-xl font-semibold tabular-nums"
                :class="figure.bad ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'"
              >
                {{ figure.value }}
              </dd>
              <dd
                v-if="figure.note"
                class="text-xs text-gray-400 dark:text-gray-500"
              >
                {{ figure.note }}
              </dd>
            </div>
          </dl>
        </UCard>

        <!-- Who, then how it went, then what FoodChat took it to be: the
             order somebody narrows a pile of conversations in. -->
        <div class="space-y-3">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div
              class="inline-flex shrink-0 rounded-lg border border-gray-200 p-0.5 dark:border-white/10"
              role="group"
              aria-label="Who was talking"
            >
              <button
                v-for="option in WHO"
                :key="option.value"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                :class="filters.who === option.value
                  ? 'bg-gray-100 font-medium text-gray-900 dark:bg-white/10 dark:text-white'
                  : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'"
                :aria-pressed="filters.who === option.value"
                @click="filters.who = option.value"
              >
                {{ option.label }}
              </button>
            </div>
            <USelectMenu
              v-model="intentChoice"
              :items="intentOptions"
              value-key="value"
              label-key="label"
              leading-icon="i-lucide-split"
              class="w-full lg:w-64"
              aria-label="What FoodChat read a turn as"
            />
            <UInput
              v-model="searchInput"
              icon="i-lucide-search"
              placeholder="Conversation id or visit reference"
              class="w-full font-mono lg:max-w-xs"
              autocomplete="off"
              aria-label="Search by conversation id or visit reference"
              @keydown.enter="commitSearch"
            />
          </div>

          <div
            class="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="How it went"
          >
            <button
              v-for="quick in OUTCOMES"
              :key="quick.value"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="filters.outcome === quick.value
                ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400/50 dark:bg-brand-500/10 dark:text-brand-300'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/5'"
              :aria-pressed="filters.outcome === quick.value"
              @click="filters.outcome = filters.outcome === quick.value ? '' : quick.value"
            >
              <UIcon
                :name="quick.icon"
                class="h-3.5 w-3.5"
              />
              {{ quick.label }}
            </button>
            <UButton
              v-if="hasActiveFilters"
              color="neutral"
              variant="link"
              size="xs"
              @click="resetFilters"
            >
              Clear filters
            </UButton>
          </div>
        </div>

        <UCard
          v-if="loading && !list"
          :ui="{ body: 'p-0' }"
          class="border border-gray-200/70 dark:border-white/10"
        >
          <div
            class="animate-pulse divide-y divide-gray-100 px-5 dark:divide-zinc-800"
            role="status"
            aria-live="polite"
            aria-label="Loading conversations"
          >
            <div
              v-for="n in 8"
              :key="n"
              class="flex gap-6 py-4"
            >
              <span class="h-3 w-20 rounded bg-gray-200 dark:bg-zinc-800" />
              <span class="h-3 flex-1 rounded bg-gray-200 dark:bg-zinc-800" />
              <span class="h-3 w-24 rounded bg-gray-200 dark:bg-zinc-800" />
            </div>
          </div>
        </UCard>

        <UCard
          v-else-if="failed"
          :ui="{ body: 'p-0' }"
          class="border border-gray-200/70 dark:border-white/10"
        >
          <ConsoleInsightsEmptyState
            failed
            title="The conversations could not be loaded"
            hint="The request to the API failed. This is not an empty period and not a filter with no matches. Retry, and if it persists check the gateway."
          />
        </UCard>

        <UCard
          v-else
          :ui="{ body: 'p-0' }"
          class="flex flex-col overflow-hidden border border-gray-200/70 dark:border-white/10"
        >
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200/70 px-5 py-3 dark:border-white/10">
            <div class="min-w-0">
              <h3 class="truncate text-base font-semibold text-gray-900 dark:text-white">
                Conversations
              </h3>
              <p class="truncate text-xs text-gray-500 dark:text-gray-400">
                {{ hasActiveFilters ? 'Narrowed by the filters above, newest first.' : 'Newest first.' }}
                {{ showingLabel }}
              </p>
            </div>
            <!-- Three ways out: the list for a spreadsheet, the conversations
                 themselves for a notebook, and the addresses for a script. -->
            <div class="flex flex-wrap items-center gap-2">
              <ConsoleInsightsExportButton
                :path="csvPath"
                filename="wisefood-foodchat-conversations.csv"
                label="List as CSV"
                icon="i-lucide-table"
              />
              <ConsoleInsightsExportButton
                :path="jsonlPath"
                filename="wisefood-foodchat-conversations.jsonl"
                label="With what was said (JSONL)"
                icon="i-lucide-file-json"
                @saved="onTranscriptsSaved"
              />
              <UButton
                color="neutral"
                variant="ghost"
                size="xs"
                :icon="showApi ? 'i-lucide-chevron-up' : 'i-lucide-terminal'"
                :aria-expanded="showApi"
                @click="showApi = !showApi"
              >
                From a script
              </UButton>
            </div>
          </div>

          <div
            v-if="showApi"
            class="space-y-2 border-b border-gray-200/70 bg-gray-50/60 px-5 py-4 text-sm dark:border-white/10 dark:bg-white/[0.03]"
          >
            <p class="text-gray-600 dark:text-gray-300">
              The same list and the same files, for an account with the expert or admin role.
              These addresses carry the filters set above. Every read is recorded, like a read here.
            </p>
            <div class="flex items-center gap-2">
              <div
                class="inline-flex rounded-lg border border-gray-200 p-0.5 dark:border-white/10"
                role="group"
                aria-label="Snippet language"
              >
                <button
                  v-for="option in SNIPPETS"
                  :key="option"
                  type="button"
                  class="rounded-md px-2.5 py-0.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  :class="snippetKind === option
                    ? 'bg-gray-100 font-medium text-gray-900 dark:bg-white/10 dark:text-white'
                    : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'"
                  :aria-pressed="snippetKind === option"
                  @click="snippetKind = option"
                >
                  {{ option }}
                </button>
              </div>
              <UButton
                size="xs"
                color="neutral"
                variant="outline"
                :icon="snippetCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                @click="copySnippet"
              >
                {{ snippetCopied ? 'Copied' : 'Copy' }}
              </UButton>
            </div>
            <pre class="overflow-x-auto rounded-md bg-white p-3 text-xs leading-relaxed text-gray-800 ring-1 ring-inset ring-gray-200 dark:bg-zinc-900 dark:text-gray-200 dark:ring-white/10"><code>{{ snippet }}</code></pre>
          </div>

          <ConsoleInsightsEmptyState
            v-if="!rows.length"
            :title="list ? 'No conversations match these filters.' : 'No conversation records available.'"
            :hint="list
              ? 'Widen the period, or clear a filter.'
              : 'Conversations appear once the analytics schema is applied and FoodChat is reporting its turns.'"
            icon="i-lucide-messages-square"
          />

          <ul
            v-else
            class="divide-y divide-gray-100 dark:divide-zinc-800"
          >
            <li
              v-for="row in rows"
              :key="row.conversation_id"
              class="px-5 py-3"
            >
              <div class="grid gap-x-4 gap-y-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
                <div class="flex gap-2 text-sm sm:block">
                  <p class="text-gray-900 dark:text-white">
                    {{ formatWhen(row.started_at) }}
                  </p>
                  <p class="text-gray-500 sm:text-xs dark:text-gray-400">
                    {{ formatDuration(row.duration_seconds) }}
                  </p>
                </div>

                <div class="min-w-0 space-y-1.5">
                  <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span class="font-medium text-gray-900 dark:text-white">{{ row.who === 'guest' ? 'Guest' : 'Signed in' }}</span>
                    <NuxtLink
                      v-if="row.user_id"
                      :to="`/console/insights/users/${encodeURIComponent(row.user_id)}`"
                      class="font-mono text-xs text-gray-400 hover:text-brand-600 hover:underline dark:text-gray-500 dark:hover:text-brand-300"
                      title="This person's other activity"
                    >{{ personLabel(row.user_id) }}</NuxtLink>
                    <span class="text-gray-600 dark:text-gray-300">{{ facts(row) }}</span>
                  </p>
                  <ConsoleInsightsJourneyPath
                    v-if="row.path.length"
                    :steps="row.path"
                  />
                  <!-- What somebody said when they were unhappy is the reason
                       to read the conversation, so it is on the row. -->
                  <p
                    v-for="(reason, index) in row.down_reasons"
                    :key="index"
                    class="truncate text-sm italic text-red-700 dark:text-red-400"
                  >
                    “{{ reason }}”
                  </p>
                </div>

                <div class="flex flex-wrap items-start gap-1.5 sm:max-w-[20rem] sm:justify-end">
                  <UBadge
                    v-for="flag in flagsOf(row)"
                    :key="flag.key"
                    :color="flag.tone === 'bad' ? 'error' : flag.tone === 'warn' ? 'warning' : 'success'"
                    variant="subtle"
                    size="sm"
                    :icon="flag.icon"
                  >
                    {{ flag.label }}
                  </UBadge>
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="outline"
                    :icon="open.has(row.conversation_id) ? 'i-lucide-chevron-up' : 'i-lucide-message-square-quote'"
                    :aria-expanded="open.has(row.conversation_id)"
                    @click="toggle(row.conversation_id)"
                  >
                    {{ open.has(row.conversation_id) ? 'Hide' : 'Read' }}
                  </UButton>
                  <UButton
                    v-if="row.visits.length"
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    trailing-icon="i-lucide-arrow-up-right"
                    :to="`/console/insights/sessions/${encodeURIComponent(row.visits[row.visits.length - 1] ?? '')}`"
                    :title="row.visits.length > 1
                      ? `The latest of the ${row.visits.length} visits this conversation happened in`
                      : 'The visit this conversation happened in'"
                  >
                    Visit
                  </UButton>
                </div>
              </div>

              <div
                v-if="open.has(row.conversation_id)"
                class="mt-3 space-y-2"
              >
                <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-400 dark:text-gray-500">
                  <span>Conversation</span>
                  <span class="break-all font-mono text-gray-600 dark:text-gray-300">{{ row.conversation_id }}</span>
                  <template v-if="row.visits.length > 1">
                    <span>· in {{ row.visits.length }} visits:</span>
                    <NuxtLink
                      v-for="visit in row.visits"
                      :key="visit"
                      :to="`/console/insights/sessions/${encodeURIComponent(visit)}`"
                      class="font-mono text-brand-600 hover:underline dark:text-brand-300"
                    >{{ visit }}</NuxtLink>
                  </template>
                </p>
                <ConsoleInsightsConversationReader
                  :conversation-id="row.conversation_id"
                  :row="row"
                />
              </div>
            </li>
          </ul>

          <div
            v-if="list && list.total > pageSize"
            class="flex items-center justify-between gap-3 border-t border-gray-200/70 px-5 py-3 dark:border-white/10"
          >
            <span class="text-xs text-gray-500 dark:text-gray-400">{{ showingLabel }}</span>
            <div class="flex gap-2">
              <UButton
                color="neutral"
                variant="outline"
                size="xs"
                icon="i-lucide-chevron-left"
                :disabled="offset <= 0 || loading"
                @click="page(-1)"
              >
                Previous
              </UButton>
              <UButton
                color="neutral"
                variant="outline"
                size="xs"
                trailing-icon="i-lucide-chevron-right"
                :disabled="offset + pageSize >= list.total || loading"
                @click="page(1)"
              >
                Next
              </UButton>
            </div>
          </div>
        </UCard>
      </div>
    </UPageBody>
  </UPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useInsightsLoad } from '~/composables/useInsightsLoad'
import { useInsightsRange } from '~/composables/useInsightsRange'
import insightsApi, {
  type ConversationFilters,
  type ConversationList,
  type ConversationRow,
  type DownloadResult
} from '~/services/insightsApi'
import { consoleBreadcrumb } from '~/utils/consoleBreadcrumbs'
import { formatDuration } from '~/utils/deviceIcons'
import { copyText } from '~/utils/download'
import { chatStepLabel, personLabel } from '~/utils/labels'
import type { Flag } from '~/utils/sessionStory'

/**
 * FoodChat conversations as a list.
 *
 * To a reviewer of FoodChat the conversation is the unit, and the
 * console had no list of them: a conversation could only be reached through
 * the visit it happened in, one visit at a time, and nothing could be taken
 * away. This is the list — narrowed by who was talking, how it went and what
 * FoodChat took a turn to be — with each conversation readable in place and
 * three ways out: the list as a spreadsheet, the conversations themselves as
 * a file, and the addresses for a script.
 *
 * A row is how a conversation went and never what was said; the words are
 * read one conversation at a time (or in the file), and each read is recorded.
 *
 * All of the state lives in the URL, as on the sessions list: a narrowed list
 * is the thing worth sending to somebody.
 */

definePageMeta({ layout: 'default' })
useHead({ title: 'FoodChat conversations · Console' })

const breadcrumbItems = consoleBreadcrumb(
  { label: 'Analytics', icon: 'i-lucide-chart-column', to: '/console/insights' },
  { label: 'FoodChat conversations', icon: 'i-lucide-messages-square' }
)

const route = useRoute()
const router = useRouter()
const toast = useToast()

const pageSize = 50
const DEFAULT_DAYS = 30
const range = useInsightsRange(DEFAULT_DAYS)

const filters = reactive({ who: '', outcome: '', intent: '', search: '' })
const searchInput = ref('')
const offset = ref(0)
const list = ref<ConversationList | null>(null)
const open = reactive(new Set<string>())
const showApi = ref(false)

const WHO = [
  { value: '', label: 'Everyone' },
  { value: 'guests', label: 'Guests' },
  { value: 'signed_in', label: 'Signed in' }
]

/*
 * How it went, one at a time. A failed turn and a thumbs-down are where a
 * review starts; "no plan" is the conversation that did not get what planning
 * is for, and "saved" the one that did.
 */
const OUTCOMES = [
  { value: 'failed', label: 'A turn failed', icon: 'i-lucide-message-square-x' },
  { value: 'rated_down', label: 'Rated down', icon: 'i-lucide-thumbs-down' },
  { value: 'no_plan', label: 'Made no plan', icon: 'i-lucide-circle-slash' },
  { value: 'plans', label: 'Made a plan', icon: 'i-lucide-utensils' },
  { value: 'saved', label: 'Saved a plan', icon: 'i-lucide-bookmark-check' }
]

const first = (value: unknown): string => {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

function hydrateFromRoute() {
  filters.who = WHO.some(o => o.value === first(route.query.who)) ? first(route.query.who) : ''
  filters.outcome = OUTCOMES.some(o => o.value === first(route.query.did)) ? first(route.query.did) : ''
  filters.intent = first(route.query.intent)
  filters.search = first(route.query.q)
  searchInput.value = filters.search
  const start = Number(first(route.query.offset))
  offset.value = Number.isInteger(start) && start > 0 ? start : 0
}

function buildRouteQuery(): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.who) query.who = filters.who
  if (filters.outcome) query.did = filters.outcome
  if (filters.intent) query.intent = filters.intent
  if (filters.search) query.q = filters.search
  if (offset.value > 0) query.offset = String(offset.value)
  return query
}

// Carried from the source the range composable writes from, not read back off
// the URL: see the sessions list, where the two navigations race.
function rangeQuery(): Record<string, string> {
  const query: Record<string, string> = {}
  if (range.value.since || range.value.until) {
    if (range.value.since) query.since = range.value.since
    if (range.value.until) query.until = range.value.until
  } else if (range.value.days !== DEFAULT_DAYS) {
    query.days = String(range.value.days)
  }
  return query
}

const hasActiveFilters = computed(() =>
  Boolean(filters.who || filters.outcome || filters.intent || filters.search)
)

/** The filters as the API takes them, without a page: shared by the list and both exports. */
const apiFilters = computed<ConversationFilters>(() => ({
  days: range.value.days,
  since: range.value.since,
  until: range.value.until,
  who: filters.who || undefined,
  outcome: filters.outcome || undefined,
  intent: filters.intent || undefined,
  search: filters.search || undefined
}))

/*
 * The intent filter. "Any" carries a sentinel rather than an empty string:
 * the select is a combobox underneath, and it refuses to mount an item whose
 * value is empty.
 */
const ANY = 'any'
const intentOptions = computed(() => {
  const known = list.value?.intents ?? []
  const options = [
    { value: ANY, label: 'Any kind of turn' },
    ...known.map(row => ({
      value: row.intent,
      label: `${chatStepLabel(row.intent)} (${row.conversations.toLocaleString()})`
    }))
  ]
  // A link somebody sent may name an intent this period no longer has.
  if (filters.intent && !known.some(row => row.intent === filters.intent)) {
    options.push({ value: filters.intent, label: chatStepLabel(filters.intent) })
  }
  return options
})
const intentChoice = computed({
  get: () => filters.intent || ANY,
  set: (value: string) => {
    filters.intent = value === ANY ? '' : value
  }
})

const rows = computed(() => list.value?.conversations ?? [])

const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '')

const figures = computed(() => {
  const t = list.value?.totals
  if (!t) return []
  const wait = t.median_latency_ms
  return [
    { label: 'Conversations', value: t.conversations.toLocaleString(), note: t.by_guests ? `${t.by_guests.toLocaleString()} by guests` : '' },
    { label: 'Turns', value: t.turns.toLocaleString(), note: t.conversations ? `${(t.turns / t.conversations).toFixed(1)} a conversation` : '' },
    { label: 'Made a plan', value: t.with_a_plan.toLocaleString(), note: share(t.with_a_plan, t.conversations) && `${share(t.with_a_plan, t.conversations)} of conversations` },
    { label: 'Saved a plan', value: t.with_a_saved_plan.toLocaleString(), note: share(t.with_a_saved_plan, t.with_a_plan) && `${share(t.with_a_saved_plan, t.with_a_plan)} of those with a plan` },
    { label: 'A turn failed', value: t.with_a_failed_turn.toLocaleString(), note: t.rated_down ? `${t.rated_down.toLocaleString()} rated down` : '', bad: t.with_a_failed_turn > 0 },
    { label: 'Typical wait', value: wait === null ? '—' : formatDuration(wait / 1000), note: 'for a reply, the middle conversation' }
  ]
})

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** "3 turns · 2 plans · replies in 12s · $0.0163". */
function facts(row: ConversationRow): string {
  const out = [plural(row.turns, 'turn')]
  if (row.plans_generated) out.push(plural(row.plans_generated, 'plan'))
  if (row.avg_latency_ms !== null) out.push(`replies in ${formatDuration(row.avg_latency_ms / 1000)}`)
  if (row.cost_usd) out.push(`$${row.cost_usd.toFixed(4)}`)
  return out.join(' · ')
}

function flagsOf(row: ConversationRow): Flag[] {
  const flags: Flag[] = []
  if (row.rated_down) flags.push({ key: 'down', label: `${row.rated_down} rated down`, icon: 'i-lucide-thumbs-down', tone: 'bad' })
  if (row.failed_turns) flags.push({ key: 'failed', label: plural(row.failed_turns, 'failed turn'), icon: 'i-lucide-message-square-x', tone: 'bad' })
  if (row.busy_turns) flags.push({ key: 'busy', label: `${row.busy_turns} sent while busy`, icon: 'i-lucide-hourglass', tone: 'warn' })
  if (row.rated_up) flags.push({ key: 'up', label: `${row.rated_up} rated up`, icon: 'i-lucide-thumbs-up', tone: 'good' })
  if (row.plans_saved) flags.push({ key: 'saved', label: 'plan saved', icon: 'i-lucide-bookmark-check', tone: 'good' })
  return flags
}

/** "Today 10:02", "Mon 13 Nov 18:40": how a list of conversations is scanned. */
function formatWhen(value: string | null) {
  if (!value) return '—'
  const when = new Date(value)
  if (Number.isNaN(when.getTime())) return '—'
  const time = when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (when.toDateString() === today.toDateString()) return `Today ${time}`
  if (when.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`
  return `${when.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} ${time}`
}

const showingLabel = computed(() => {
  const total = list.value?.total ?? 0
  const shown = rows.value.length
  if (!total || !shown) return ''
  return `Showing ${offset.value + 1}–${offset.value + shown} of ${total.toLocaleString()}.`
})

function toggle(id: string) {
  if (open.has(id)) open.delete(id)
  else open.add(id)
}

function page(direction: number) {
  offset.value = Math.max(0, offset.value + direction * pageSize)
}

function resetFilters() {
  filters.who = ''
  filters.outcome = ''
  filters.intent = ''
  filters.search = ''
  searchInput.value = ''
}

// --- ways out ---------------------------------------------------------------

/** How many conversations one file of transcripts holds (the gateway's cap). */
const TRANSCRIPT_EXPORT = 500

const csvPath = computed(() => insightsApi.conversationsExportPath('csv', { ...apiFilters.value, limit: 1000 }))
const jsonlPath = computed(() =>
  insightsApi.conversationsExportPath('jsonl', { ...apiFilters.value, limit: TRANSCRIPT_EXPORT })
)

function onTranscriptsSaved(result: DownloadResult) {
  const total = result.total
  const partial = total !== null && total > TRANSCRIPT_EXPORT
  toast.add({
    title: partial
      ? `Saved the newest ${TRANSCRIPT_EXPORT} of ${total.toLocaleString()} conversations`
      : `Saved ${total === null ? 'the' : total.toLocaleString()} conversation${total === 1 ? '' : 's'} with what was said`,
    description: partial
      ? 'A file holds 500 at most. Narrow the filters, or take the rest from a script with offset=500.'
      : 'It holds what people typed. Keep it where the console\'s own data would be kept.',
    color: partial ? 'warning' : 'success'
  })
}

const SNIPPETS = ['curl', 'Python'] as const
const snippetKind = ref<typeof SNIPPETS[number]>('curl')
const snippetCopied = ref(false)

const snippet = computed(() => {
  const listUrl = insightsApi.apiUrl(
    insightsApi.conversationsExportPath('csv', { ...apiFilters.value, limit: 200 }).replace('conversations.csv', 'conversations')
  )
  const base = listUrl.split('/analytics/')[0] ?? ''
  const fileUrl = insightsApi.apiUrl(jsonlPath.value)
  if (snippetKind.value === 'curl') {
    return [
      '# 1. Sign in with your own account (it needs the expert or admin role)',
      `TOKEN=$(curl -s -X POST ${base}/system/login \\`,
      '  -H \'Content-Type: application/json\' \\',
      '  -d \'{"username": "you@example.org", "password": "..."}\' | jq -r .result.access_token)',
      '',
      '# 2. The list: how each conversation went, no words. Page with &offset=',
      `curl -s -H "Authorization: Bearer $TOKEN" \\`,
      `  "${listUrl}" | jq .result.conversations`,
      '',
      '# 3. One conversation, with what was said',
      `curl -s -H "Authorization: Bearer $TOKEN" \\`,
      `  "${base}/analytics/foodchat/conversations/<conversation_id>" | jq .result.transcript`,
      '',
      '# 4. Everything that matches, one JSON object per line (500 a call; then &offset=500)',
      `curl -s -H "Authorization: Bearer $TOKEN" \\`,
      `  "${fileUrl}" -o conversations.jsonl`
    ].join('\n')
  }
  const params = Object.entries({
    days: apiFilters.value.days,
    since: apiFilters.value.since,
    until: apiFilters.value.until,
    who: apiFilters.value.who,
    outcome: apiFilters.value.outcome,
    intent: apiFilters.value.intent,
    search: apiFilters.value.search
  }).filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`).join(', ')
  return [
    '# pip install wisefood',
    'import json',
    'from wisefood import Client, Credentials',
    '',
    `client = Client("${base.replace(/\/api\/v\d+$/, '')}",`,
    '                Credentials(username="you@example.org", password="..."))',
    '',
    '# The list: how each conversation went, no words',
    'rows, offset = [], 0',
    'while True:',
    `    page = client.get("analytics/foodchat/conversations", ${params}, limit=200, offset=offset).json()["result"]`,
    '    rows += page["conversations"]',
    '    offset += len(page["conversations"])',
    '    if not page["conversations"] or offset >= page["total"]:',
    '        break',
    '',
    '# Each conversation with what was said',
    'with open("conversations.jsonl", "w", encoding="utf-8") as out:',
    '    for row in rows:',
    '        read = client.get(f"analytics/foodchat/conversations/{row[\'conversation_id\']}").json()["result"]',
    '        if read["available"]:',
    '            out.write(json.dumps({**row, **read["transcript"]}, ensure_ascii=False) + "\\n")'
  ].join('\n')
})

async function copySnippet() {
  if (await copyText(snippet.value)) {
    snippetCopied.value = true
    setTimeout(() => {
      snippetCopied.value = false
    }, 1500)
  }
}

// --- loading ----------------------------------------------------------------

async function load() {
  list.value = await insightsApi.getConversations({
    ...apiFilters.value,
    limit: pageSize,
    offset: offset.value
  })
}

const { loading, failed, loadedAt, reload, busy } = useInsightsLoad(load, () => {
  const data = list.value
  return !data || (!data.conversations.length && !data.intents.length)
})

function syncAndLoad() {
  void router.replace({ query: { ...rangeQuery(), ...buildRouteQuery() } })
  void reload()
}

// A keystroke is not a query: commit on a pause, or on Enter.
let searchTimer: ReturnType<typeof setTimeout> | undefined
function commitSearch() {
  clearTimeout(searchTimer)
  filters.search = searchInput.value.trim()
}
watch(searchInput, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(commitSearch, 400)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

// Any change to what is being asked for starts again at the first page.
watch([filters, range], () => {
  open.clear()
  if (offset.value !== 0) {
    offset.value = 0
    return
  }
  syncAndLoad()
}, { deep: true })

watch(offset, () => {
  open.clear()
  syncAndLoad()
})

hydrateFromRoute()
onMounted(() => {
  void reload()
})
</script>
