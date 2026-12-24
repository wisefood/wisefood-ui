<template>
  <div class="min-h-screen flex items-center justify-center bg-white dark:bg-zinc-950 px-6 text-zinc-900 dark:text-zinc-100">
    <main class="max-w-md text-center">
      <p class="text-sm font-semibold text-primary-600 dark:text-primary-400">
        {{ notFound ? 'Page not found' : 'Something went wrong' }}
      </p>
      <h1 class="mt-2 text-2xl font-semibold">
        {{ notFound ? 'We could not find that page.' : 'This page stopped working.' }}
      </h1>
      <p class="mt-3 leading-7 text-zinc-600 dark:text-zinc-400">
        {{ notFound
          ? 'The link may be old or mistyped.'
          : 'Nothing you saved is lost. Reloading usually fixes it; if it keeps happening, use “Report a problem” once you are back.' }}
      </p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <UButton
          v-if="!notFound"
          icon="i-lucide-rotate-ccw"
          @click="reload"
        >
          Reload
        </UButton>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-house"
          @click="goHome"
        >
          Go to the start
        </UButton>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

/**
 * The page Nuxt shows for a fatal error, instead of its bare default.
 *
 * It never prints the error itself: a message can carry internal detail or
 * a piece of somebody's data, and the reader can do nothing with it (the
 * error report has it). English only on purpose: this page must render when
 * whatever broke was the translations.
 */
const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error?.statusCode === 404)

useHead({ title: notFound.value ? 'Page not found' : 'Something went wrong' })

function reload() {
  window.location.reload()
}

function goHome() {
  clearError({ redirect: '/' })
}
</script>
