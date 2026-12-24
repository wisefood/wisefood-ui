<template>
  <div class="mx-auto max-w-md px-6 py-16 text-center">
    <p class="text-sm font-semibold text-primary-600 dark:text-primary-400">
      Something went wrong
    </p>
    <p class="mt-2 leading-7 text-zinc-600 dark:text-zinc-400">
      This part of the page stopped working. Nothing you saved is lost.
    </p>
    <div class="mt-5 flex flex-wrap justify-center gap-3">
      <UButton
        icon="i-lucide-rotate-ccw"
        @click="props.clear()"
      >
        Try again
      </UButton>
      <UButton
        color="neutral"
        variant="outline"
        @click="reload"
      >
        Reload the page
      </UButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'

/** The notice an `AppErrorBoundary` shows; going to another page clears it. */
const props = defineProps<{ clear: () => void }>()
const route = useRoute()

watch(() => route.fullPath, () => props.clear())

function reload() {
  window.location.reload()
}
</script>
