<template>
  <UButton
    color="neutral"
    variant="outline"
    size="xs"
    :icon="icon"
    :loading="busy"
    @click="save"
  >
    {{ label }}
  </UButton>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import insightsApi, { type DownloadResult } from '~/services/insightsApi'

/*
 * A report as a file.
 *
 * The evaluation work this console exists to support happens in spreadsheets
 * and notebooks; a table that can only be read on screen is where the workflow
 * stops.
 *
 * This was a plain link, on the reasoning that the browser's own download
 * handling should do the work. It never worked: the export sits behind a
 * bearer token, a link sends none, and every one of these buttons answered
 * "Bearer token is missing". So the file is fetched with the token and saved
 * from memory, and a failure says so instead of opening a page of JSON.
 */
const props = withDefaults(defineProps<{
  /** A report from the gateway's export list. Ignored when `path` is given. */
  report?: string
  days?: number
  limit?: number
  label?: string
  /** Any other export, as a path relative to the API. */
  path?: string
  /** What to call the file when the response does not say. */
  filename?: string
  icon?: string
}>(), {
  report: '',
  days: 30,
  limit: 1000,
  label: 'Export CSV',
  path: '',
  filename: '',
  icon: 'i-lucide-download'
})

const emit = defineEmits<{ saved: [result: DownloadResult] }>()

const toast = useToast()
const busy = ref(false)

async function save() {
  if (busy.value) return
  busy.value = true
  try {
    const path = props.path || insightsApi.exportPath(props.report, props.days, props.limit)
    const result = await insightsApi.download(path, props.filename || `wisefood-${props.report || 'export'}.csv`)
    if (result.ok) {
      emit('saved', result)
    } else {
      toast.add({
        title: 'The file could not be downloaded',
        description: 'The API did not send it. Try again; if it keeps failing, the gateway is the place to look.',
        color: 'error'
      })
    }
  } finally {
    busy.value = false
  }
}
</script>
