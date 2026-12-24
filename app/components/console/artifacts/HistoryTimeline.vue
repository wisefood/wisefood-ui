<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ArtifactEvent } from '~/services/artifactVersionsApi'

defineProps<{
  events: ArtifactEvent[]
  total: number
  loading?: boolean
  formatDateTime: (value: string) => string
}>()

defineEmits<{ more: [] }>()

const { t, te } = useI18n()

const ICONS: Record<string, string> = {
  created: 'i-lucide-file-plus',
  version_uploaded: 'i-lucide-upload',
  version_activated: 'i-lucide-check-circle',
  metadata_updated: 'i-lucide-pen-square',
  version_deleted: 'i-lucide-trash-2',
  version_purged: 'i-lucide-flame',
  artifact_deleted: 'i-lucide-trash-2',
  artifact_purged: 'i-lucide-flame',
  migration: 'i-lucide-database'
}

function eventLabel(event: ArtifactEvent) {
  const key = `artifactVersions.events.${event.event}`
  if (!te(key)) return event.event

  if (event.event === 'version_activated' && event.previous_version) {
    return t('artifactVersions.events.version_activated_from', {
      version: event.version ?? '',
      previous: event.previous_version
    })
  }

  return t(key, { version: event.version ?? '' })
}

function fieldLabel(field: string) {
  const key = `artifactVersions.fields.${field}`
  return te(key) ? t(key) : field
}

function fieldValue(value: unknown) {
  return value === null || value === undefined || value === ''
    ? t('artifactVersions.fields.empty')
    : String(value)
}

/** Only metadata edits show before and after: elsewhere they are file internals. */
function changes(event: ArtifactEvent) {
  if (event.event !== 'metadata_updated') return []

  return Object.keys(event.after ?? {}).map(field => ({
    field,
    before: fieldValue(event.before?.[field]),
    after: fieldValue(event.after?.[field])
  }))
}
</script>

<template>
  <div>
    <p
      v-if="!events.length && !loading"
      class="text-sm text-gray-500 dark:text-gray-400"
    >
      {{ t('artifactVersions.history.empty') }}
    </p>

    <ol class="space-y-3 border-l border-gray-200 pl-4 dark:border-white/10">
      <li
        v-for="event in events"
        :key="event.id"
      >
        <div class="flex items-start gap-2">
          <UIcon
            :name="ICONS[event.event] || 'i-lucide-circle'"
            class="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
          />
          <div class="min-w-0">
            <p class="text-sm text-gray-900 dark:text-white">
              {{ eventLabel(event) }}
            </p>
            <p class="text-[0.6875rem] text-gray-500 dark:text-gray-400">
              {{ event.actor || t('artifactVersions.unknown') }} · {{ formatDateTime(event.at) }}
            </p>
            <p
              v-for="change in changes(event)"
              :key="change.field"
              class="break-words text-xs text-gray-600 dark:text-gray-300"
            >
              <span class="font-medium">{{ fieldLabel(change.field) }}:</span>
              {{ change.before }} → {{ change.after }}
            </p>
            <p
              v-if="event.note"
              class="break-words text-xs italic text-gray-600 dark:text-gray-300"
            >
              {{ event.note }}
            </p>
          </div>
        </div>
      </li>
    </ol>

    <UButton
      v-if="events.length < total"
      color="neutral"
      variant="ghost"
      size="sm"
      class="mt-3"
      :loading="loading"
      @click="$emit('more')"
    >
      {{ t('artifactVersions.history.more') }}
    </UButton>
  </div>
</template>
