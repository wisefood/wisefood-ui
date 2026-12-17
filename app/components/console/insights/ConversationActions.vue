<template>
  <div
    class="flex flex-wrap items-center gap-1.5"
    role="group"
    aria-label="Take this conversation away"
  >
    <UButton
      size="xs"
      color="neutral"
      variant="outline"
      :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
      @click="copy"
    >
      {{ copied ? 'Copied' : 'Copy as text' }}
    </UButton>
    <UButton
      size="xs"
      color="neutral"
      variant="outline"
      icon="i-lucide-braces"
      @click="saveJson"
    >
      Download JSON
    </UButton>
    <UButton
      size="xs"
      color="neutral"
      variant="ghost"
      icon="i-lucide-file-text"
      @click="saveTxt"
    >
      Download text
    </UButton>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ConversationReview, ConversationRow } from '~/services/insightsApi'
import { conversationAsJson, conversationAsText, conversationFilename } from '~/utils/conversationExport'
import { copyText, saveText } from '~/utils/download'

/**
 * A conversation that is on screen, taken away: copied, or saved as a file.
 *
 * From the copy the page already holds. Opening the conversation was the
 * read, and it is on the record; saving what is in front of you is not a
 * second one.
 */
const props = defineProps<{
  transcript: NonNullable<ConversationReview['transcript']>
  /** The list's row for it, when there is one: how it went travels with it. */
  row?: ConversationRow | null
}>()

const toast = useToast()
const copied = ref(false)

async function copy() {
  if (await copyText(conversationAsText(props.transcript, props.row))) {
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } else {
    toast.add({
      title: 'The browser refused the clipboard',
      description: 'Download the text instead.',
      color: 'warning'
    })
  }
}

function saveJson() {
  saveText(
    conversationAsJson(props.transcript, props.row),
    conversationFilename(props.transcript, 'json'),
    'application/json'
  )
}

function saveTxt() {
  saveText(conversationAsText(props.transcript, props.row), conversationFilename(props.transcript, 'txt'))
}
</script>
