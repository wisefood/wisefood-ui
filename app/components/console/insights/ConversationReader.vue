<template>
  <div class="rounded-lg border border-gray-200/70 bg-gray-50/60 p-3 text-sm dark:border-white/10 dark:bg-white/[0.03]">
    <div
      v-if="loading"
      class="animate-pulse space-y-2"
      role="status"
      aria-label="Loading the conversation"
    >
      <div class="h-3 w-2/3 rounded bg-gray-200 dark:bg-zinc-800" />
      <div class="h-3 w-1/2 rounded bg-gray-200 dark:bg-zinc-800" />
      <div class="h-3 w-3/5 rounded bg-gray-200 dark:bg-zinc-800" />
    </div>

    <p
      v-else-if="!transcript"
      class="text-gray-500 dark:text-gray-400"
    >
      {{ unavailable }}
    </p>

    <div
      v-else
      class="space-y-3"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ transcript.messages.length }} message{{ transcript.messages.length === 1 ? '' : 's' }}
          <template v-if="transcript.plans.length">
            · {{ transcript.plans.length }} plan{{ transcript.plans.length === 1 ? '' : 's' }}
          </template>
          <template v-if="transcript.truncated">
            · only the first {{ transcript.messages.length }} are shown
          </template>
        </p>
        <ConsoleInsightsConversationActions
          :transcript="transcript"
          :row="row"
        />
      </div>

      <p
        v-if="!transcript.messages.length"
        class="text-gray-500 dark:text-gray-400"
      >
        FoodChat holds this conversation but no messages in it.
      </p>

      <ol
        class="space-y-2"
        aria-label="The conversation"
      >
        <li
          v-for="message in transcript.messages"
          :key="message.id"
          class="rounded-md px-3 py-2"
          :class="message.role === 'user' ? 'bg-white dark:bg-zinc-900' : 'bg-gray-100/70 dark:bg-white/5'"
        >
          <p class="mb-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500 dark:text-gray-400">
            <span class="font-medium text-gray-700 dark:text-gray-200">{{ message.role === 'user' ? 'Member' : 'FoodChat' }}</span>
            <span
              v-if="message.timestamp"
              :title="new Date(message.timestamp).toLocaleString()"
            >{{ timeOfDay(message.timestamp) }}</span>
            <!-- The intent is FoodChat's reading of what the member wrote, so
                 it is said on the member's message. A reply carries the same
                 stamp; repeating it there reads as if FoodChat had asked. -->
            <span v-if="message.intent && message.role === 'user'">FoodChat read it as: {{ chatStepLabel(message.intent) }}</span>
            <span v-else-if="message.intent && !askedBefore(message)">Handled as: {{ chatStepLabel(message.intent) }}</span>
          </p>
          <p class="whitespace-pre-line break-words text-gray-900 dark:text-white">
            {{ message.content }}<span
              v-if="message.truncated"
              class="text-gray-400"
            > … (cut short)</span>
          </p>

          <!-- A reply that made a plan: what the plan was asked for, and the
               plan itself one click further, where the reply is. -->
          <div
            v-if="message.plan_id && message.role !== 'user'"
            class="mt-2 space-y-2"
          >
            <ConsoleInsightsPlanRequestSummary
              v-if="planOf(message.plan_id)"
              :request="planOf(message.plan_id)?.request"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="outline"
              :icon="openPlan === message.plan_id ? 'i-lucide-chevron-up' : 'i-lucide-utensils'"
              :aria-expanded="openPlan === message.plan_id"
              @click="openPlan = openPlan === message.plan_id ? null : message.plan_id"
            >
              {{ openPlan === message.plan_id ? 'Hide the plan' : 'Show the plan' }}
            </UButton>
            <ConsoleInsightsSessionPlanPeek
              v-if="openPlan === message.plan_id"
              :plan-id="message.plan_id"
            />
          </div>
        </li>
      </ol>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import insightsApi, { type ConversationReview, type ConversationRow } from '~/services/insightsApi'
import { chatStepLabel } from '~/utils/labels'

/**
 * One FoodChat conversation, whole: what the person wrote, what FoodChat took
 * each message to be, what it answered, and for each plan what it was asked
 * for. With a way to take it away.
 *
 * The same read as "Show what was said" on a session's turn, which shows one
 * exchange and keeps the rest a click away. Here the conversation is the
 * thing being read, so all of it is on screen. Reviewers only; the gateway
 * records the read.
 */
const props = defineProps<{
  conversationId: string
  /** The list's row for it, so an export can carry how it went. */
  row?: ConversationRow | null
}>()

const loading = ref(true)
const review = ref<ConversationReview | null>(null)
const openPlan = ref<string | null>(null)

const transcript = computed(() => (review.value?.available ? review.value.transcript : null))

const unavailable = computed(() =>
  review.value?.reason ?? 'The conversation could not be loaded. FoodChat or the gateway did not answer.'
)

/** Whether the member's message this reply answers already says the intent. */
function askedBefore(message: { id: number }) {
  const messages = transcript.value?.messages ?? []
  const index = messages.findIndex(m => m.id === message.id)
  const previous = index > 0 ? messages[index - 1] : null
  return Boolean(previous && previous.role === 'user' && previous.intent)
}

function planOf(planId: string) {
  return transcript.value?.plans.find(plan => plan.plan_id === planId) ?? null
}

function timeOfDay(iso: string) {
  const at = new Date(iso)
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

onMounted(async () => {
  review.value = await insightsApi.getConversation(props.conversationId)
  loading.value = false
})
</script>
