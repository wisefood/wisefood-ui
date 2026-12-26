<template>
  <NuxtErrorBoundary>
    <BoundaryReporter>
      <slot />
    </BoundaryReporter>
    <template #error="{ clearError }">
      <AppErrorFallback :clear="clearError" />
    </template>
  </NuxtErrorBoundary>
</template>

<script setup lang="ts">
import { defineComponent, onErrorCaptured, type ComponentPublicInstance } from 'vue'

/**
 * Keeps one broken page from blanking the app.
 *
 * Wraps each layout's content. A render error below it (one bad field in an
 * answer, a plan or a console table: a null where a list was expected)
 * replaces the page body with a short notice and a way out, while the header
 * and navigation keep working. Before this there was no boundary anywhere,
 * so such an error left a blank page with no way back but the address bar.
 *
 * What it caught is logged to the console with the component and route, so a
 * page that only shows the notice can still be diagnosed. Sentry, when it is
 * on, already receives the error: the boundary passes it to Nuxt's `vue:error`
 * hook, which @sentry/nuxt reports.
 */
const route = useRoute()

function componentName(instance: ComponentPublicInstance | null): string {
  const type = instance?.$.type as { __name?: string, name?: string } | undefined
  return type?.__name || type?.name || 'anonymous component'
}

/** Sits just inside the boundary: logs each error on its way up, then lets it through. */
const BoundaryReporter = defineComponent({
  name: 'AppErrorBoundaryReporter',
  setup(_, { slots }) {
    onErrorCaptured((error, instance, info) => {
      console.error(
        `[AppErrorBoundary] ${route.fullPath}: <${componentName(instance)}> failed (${info}); showing the fallback.`,
        error
      )
    })
    return () => slots.default?.()
  }
})
</script>
