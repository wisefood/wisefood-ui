<template>
  <NuxtErrorBoundary>
    <slot />
    <template #error="{ clearError }">
      <AppErrorFallback :clear="clearError" />
    </template>
  </NuxtErrorBoundary>
</template>

<script setup lang="ts">
/**
 * Keeps one broken page from blanking the app.
 *
 * Wraps each layout's content. A render error below it (one bad field in an
 * answer, a plan or a console table: a null where a list was expected)
 * replaces the page body with a short notice and a way out, while the header
 * and navigation keep working. Before this there was no boundary anywhere,
 * so such an error left a blank page with no way back but the address bar.
 */
</script>
