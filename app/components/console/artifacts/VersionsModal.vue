<script setup lang="ts">
/**
 * One artifact's file versions and history: upload, activate, delete, download.
 *
 * Which of these a caller may do on which parent is the catalog's rule, so the
 * buttons are offered by role and a refusal is shown in the catalog's words.
 */
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  activateArtifactVersion,
  deleteArtifactVersion,
  describeCatalogError,
  getArtifactDerived,
  getArtifactHistory,
  listArtifactVersions,
  type ArtifactDerived,
  type ArtifactEvent,
  type ArtifactVersion
} from '~/services/artifactVersionsApi'
import { fetchCatalogArtifactDownloadResponse, uploadArtifactVersion } from '~/services/objectStorageApi'
import { useAuthStore } from '~/stores/auth'
import { formatConsoleBytes } from '~/utils/consoleGuideCatalog'

const props = defineProps<{
  artifact: { id: string, title?: string | null } | null
  parentUrn: string
  /** Names for the guideline ids the catalog reports, where the page has them. */
  guidelines?: { id: string, label: string }[]
  /** Extra sentence for a version that was stored but not activated. */
  stagedHint?: string
  accept?: string
  maxBytes?: number
}>()

const emit = defineEmits<{
  /** The artifact record changed; the page should re-read it. */
  changed: [artifactId: string]
  ingestPassages: [artifactId: string]
}>()

const open = defineModel<boolean>('open', { required: true })

const { t, locale } = useI18n()
const toast = useToast()
const authStore = useAuthStore()

const canCurate = computed(() => authStore.hasAnyRole(['expert', 'admin']))
const isAdmin = computed(() => authStore.isAdmin)

const HISTORY_PAGE = 50

const versions = ref<ArtifactVersion[] | null>(null)
const events = ref<ArtifactEvent[]>([])
const eventTotal = ref(0)
const derived = ref<ArtifactDerived | null>(null)
const loading = ref(false)
const historyLoading = ref(false)
const historyError = ref<string | null>(null)
const failure = ref<{ message: string, conflict: boolean } | null>(null)
const outcome = ref<{ message: string, staged: boolean } | null>(null)
const showDeleted = ref(false)
const busy = ref('')

const uploadFile = ref<File | null>(null)
const uploadNote = ref('')
const uploadPending = ref(false)
const uploadInputKey = ref(0)

type ConfirmKind = 'activate' | 'delete' | 'purge'
const confirm = reactive({
  open: false,
  kind: 'activate' as ConfirmKind,
  version: 0,
  typed: ''
})

// Answers for an artifact the user has since left are dropped.
let generation = 0

const isHidden = (version: ArtifactVersion) =>
  version.status === 'deleted' || version.status === 'purged'

const hiddenCount = computed(() => (versions.value ?? []).filter(isHidden).length)

const visibleVersions = computed(() =>
  (versions.value ?? []).filter(version => showDeleted.value || !isHidden(version)))

const columns = computed(() => [
  { accessorKey: 'version', header: t('artifactVersions.columns.version') },
  { accessorKey: 'original_filename', header: t('artifactVersions.columns.file') },
  { accessorKey: 'uploaded_at', header: t('artifactVersions.columns.uploaded') },
  { accessorKey: 'change_note', header: t('artifactVersions.columns.note') },
  { id: 'actions', header: '', enableSorting: false }
])

const stalePassages = computed(() => derived.value?.textbook_passages?.from_other_versions ?? 0)
const staleGuidelines = computed(() =>
  derived.value?.guideline_source_refs?.guidelines_citing_other_versions ?? 0)

const staleGuidelineNames = computed(() => {
  const names = new Map((props.guidelines ?? []).map(item => [item.id, item.label]))
  return (derived.value?.guideline_source_refs?.guideline_ids ?? [])
    .map(id => ({ id, label: names.get(id) || id }))
})

const confirmReady = computed(() =>
  confirm.kind !== 'purge' || confirm.typed.trim().toLowerCase() === `v${confirm.version}`)

function formatDateTime(value: string | null | undefined) {
  if (!value) return t('artifactVersions.unknown')
  // The catalog writes its own clock (UTC) without saying so.
  const parsed = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed)
}

function report(error: unknown, fallback: string) {
  const { status, detail } = describeCatalogError(error)
  failure.value = { message: detail || fallback, conflict: status === 409 }
}

async function loadHistory(more = false) {
  const id = props.artifact?.id
  if (!id) return
  const current = generation
  historyLoading.value = true
  historyError.value = null

  try {
    const history = await getArtifactHistory(id, HISTORY_PAGE, more ? events.value.length : 0)
    if (current !== generation) return
    events.value = more ? [...events.value, ...history.results] : history.results
    eventTotal.value = history.total
  } catch (error) {
    if (current !== generation) return
    historyError.value = describeCatalogError(error).detail || t('artifactVersions.history.loadFailed')
  } finally {
    if (current === generation) historyLoading.value = false
  }
}

async function loadDerived() {
  const id = props.artifact?.id
  if (!id) return
  const current = generation

  try {
    const result = await getArtifactDerived(id)
    if (current === generation) derived.value = result
  } catch (error) {
    if (current === generation) report(error, t('artifactVersions.stale.loadFailed'))
  }
}

async function load() {
  const id = props.artifact?.id
  if (!id) return
  const current = ++generation
  loading.value = true
  failure.value = null

  try {
    const result = await listArtifactVersions(id)
    if (current !== generation) return
    versions.value = result
    await Promise.all([loadHistory(), loadDerived()])
  } catch (error) {
    if (current !== generation) return
    versions.value = null
    report(error, t('artifactVersions.loadFailed'))
  } finally {
    if (current === generation) loading.value = false
  }
}

/** After a 409: what is on screen is out of date, here and on the page. */
async function reload() {
  if (props.artifact) emit('changed', props.artifact.id)
  await load()
}

function resetUpload() {
  uploadFile.value = null
  uploadNote.value = ''
  uploadInputKey.value += 1
}

function selectFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  failure.value = null
  outcome.value = null

  if (file && props.accept === '.pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    failure.value = { message: t('artifactVersions.upload.pdfOnly'), conflict: false }
    resetUpload()
    return
  }

  if (file && props.maxBytes && file.size > props.maxBytes) {
    failure.value = {
      message: t('artifactVersions.upload.tooLarge', { limit: formatConsoleBytes(props.maxBytes) }),
      conflict: false
    }
    resetUpload()
    return
  }

  uploadFile.value = file
}

async function upload() {
  const id = props.artifact?.id
  if (!id || !uploadFile.value) return
  uploadPending.value = true
  failure.value = null
  outcome.value = null

  try {
    const result = await uploadArtifactVersion({
      artifactId: id,
      parentUrn: props.parentUrn,
      file: uploadFile.value,
      changeNote: uploadNote.value
    })
    const version = result.latestVersion

    if (result.id !== id || version === null) {
      throw new Error()
    }

    resetUpload()
    emit('changed', id)
    await load()

    const staged = result.activeVersion !== version
    outcome.value = {
      staged,
      message: staged
        ? [t('artifactVersions.upload.staged', { version }), props.stagedHint].filter(Boolean).join(' ')
        : t('artifactVersions.upload.active', { version })
    }
  } catch (error) {
    report(error, t('artifactVersions.upload.failed'))
  } finally {
    uploadPending.value = false
  }
}

function ask(kind: ConfirmKind, version: number) {
  Object.assign(confirm, { open: true, kind, version, typed: '' })
}

async function runConfirmed() {
  const id = props.artifact?.id
  if (!id || !confirmReady.value) return
  const { kind, version } = confirm
  busy.value = `${kind}:${version}`
  failure.value = null
  outcome.value = null

  try {
    if (kind === 'activate') {
      await activateArtifactVersion(id, version)
      emit('changed', id)
    } else {
      await deleteArtifactVersion(id, version, kind === 'purge')
    }
    confirm.open = false
    await load()
    toast.add({ title: t(`artifactVersions.done.${kind}`, { version }), color: 'success' })
  } catch (error) {
    confirm.open = false
    report(error, t('artifactVersions.actionFailed'))
  } finally {
    busy.value = ''
  }
}

async function download(version: ArtifactVersion) {
  const id = props.artifact?.id
  if (!id) return
  busy.value = `download:${version.version}`
  failure.value = null

  try {
    const response = await fetchCatalogArtifactDownloadResponse(id, version.version)

    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw Object.assign(new Error(), { status: response.status, data })
    }

    const url = window.URL.createObjectURL(await response.blob())
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = version.original_filename
      || `${id}-v${version.version}${version.file_type ? `.${version.file_type}` : ''}`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.URL.revokeObjectURL(url)
  } catch (error) {
    report(error, t('artifactVersions.downloadFailed'))
  } finally {
    busy.value = ''
  }
}

async function copyChecksum(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.add({ title: t('artifactVersions.checksumCopied'), color: 'success' })
  } catch {
    toast.add({ title: t('artifactVersions.copyFailed'), color: 'error' })
  }
}

watch(
  [open, () => props.artifact?.id],
  ([isOpen]) => {
    generation += 1
    versions.value = null
    events.value = []
    eventTotal.value = 0
    derived.value = null
    failure.value = null
    outcome.value = null
    historyError.value = null
    showDeleted.value = false
    confirm.open = false
    resetUpload()
    if (isOpen) void load()
  },
  { immediate: true }
)
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ content: 'w-[calc(100vw-2rem)] max-w-6xl sm:max-w-6xl' }"
  >
    <template #content>
      <UCard
        class="max-h-[calc(100dvh-2rem)] w-full overflow-y-auto"
        :ui="{ body: 'p-5 sm:p-6', header: 'p-5 sm:p-6' }"
      >
        <template #header>
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
                {{ t('artifactVersions.title') }}
              </h3>
              <p class="mt-1 truncate text-sm text-gray-600 dark:text-gray-300">
                {{ artifact?.title }}
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              :aria-label="t('artifactVersions.close')"
              @click="open = false"
            />
          </div>
        </template>

        <div class="space-y-5">
          <UAlert
            v-if="failure"
            color="error"
            variant="soft"
            icon="i-lucide-alert-circle"
            :title="failure.message"
            :actions="failure.conflict ? [{ label: t('artifactVersions.reload'), color: 'error', variant: 'outline', onClick: reload }] : []"
          />

          <UAlert
            v-if="outcome"
            :color="outcome.staged ? 'warning' : 'success'"
            variant="soft"
            :icon="outcome.staged ? 'i-lucide-clock' : 'i-lucide-check-circle'"
            :title="outcome.message"
          />

          <UAlert
            v-if="stalePassages"
            color="warning"
            variant="soft"
            icon="i-lucide-triangle-alert"
            :title="t('artifactVersions.stale.passagesTitle', { count: stalePassages, total: derived?.textbook_passages?.total })"
            :description="t('artifactVersions.stale.passagesNext')"
            :actions="[{ label: t('artifactVersions.stale.ingest'), color: 'warning', variant: 'outline', onClick: () => emit('ingestPassages', artifact!.id) }]"
          />

          <UAlert
            v-if="staleGuidelines"
            color="warning"
            variant="soft"
            icon="i-lucide-triangle-alert"
            :title="t('artifactVersions.stale.guidelinesTitle', { count: staleGuidelines })"
          >
            <template #description>
              <p>{{ t('artifactVersions.stale.guidelinesNext') }}</p>
              <ul class="mt-2 max-h-40 list-disc overflow-y-auto pl-4">
                <li
                  v-for="guideline in staleGuidelineNames"
                  :key="guideline.id"
                  class="break-words"
                >
                  {{ guideline.label }}
                </li>
              </ul>
            </template>
          </UAlert>

          <p
            v-if="loading && !versions"
            class="text-sm text-gray-500 dark:text-gray-400"
          >
            {{ t('artifactVersions.loading') }}
          </p>

          <template v-if="versions">
            <div
              v-if="canCurate"
              class="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200/70 p-3 dark:border-white/10"
            >
              <UFormField :label="t('artifactVersions.upload.file')">
                <input
                  :key="uploadInputKey"
                  type="file"
                  :accept="accept === '.pdf' ? 'application/pdf,.pdf' : accept"
                  :disabled="uploadPending"
                  class="block text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-gray-300 file:bg-transparent file:px-3 file:py-1.5 file:text-sm file:font-medium dark:text-gray-300 dark:file:border-white/15 dark:file:text-gray-200"
                  @change="selectFile"
                >
              </UFormField>
              <UFormField
                :label="t('artifactVersions.upload.note')"
                class="min-w-[14rem] flex-1"
              >
                <UInput
                  v-model="uploadNote"
                  :maxlength="2000"
                  :disabled="uploadPending"
                  class="w-full"
                />
              </UFormField>
              <UButton
                color="primary"
                icon="i-lucide-upload"
                :loading="uploadPending"
                :disabled="!uploadFile"
                @click="upload"
              >
                {{ t('artifactVersions.upload.submit') }}
              </UButton>
            </div>

            <div>
              <div
                v-if="hiddenCount"
                class="mb-2 flex justify-end"
              >
                <USwitch
                  v-model="showDeleted"
                  :label="t('artifactVersions.showDeleted', { count: hiddenCount })"
                />
              </div>

              <UTable
                :data="visibleVersions"
                :columns="columns"
                :loading="loading"
              >
                <template #version-cell="{ row }">
                  <div
                    class="flex items-center gap-2"
                    :class="{ 'opacity-50': isHidden(row.original) }"
                  >
                    <span class="font-medium text-gray-900 dark:text-white">v{{ row.original.version }}</span>
                    <UBadge
                      v-if="row.original.is_active"
                      color="success"
                      variant="soft"
                    >
                      {{ t('artifactVersions.active') }}
                    </UBadge>
                    <UBadge
                      v-else-if="row.original.status !== 'available'"
                      color="neutral"
                      variant="outline"
                    >
                      {{ t(`artifactVersions.status.${row.original.status}`) }}
                    </UBadge>
                  </div>
                </template>

                <template #original_filename-cell="{ row }">
                  <div
                    class="min-w-[14rem] max-w-[20rem] whitespace-normal"
                    :class="{ 'opacity-50': isHidden(row.original) }"
                  >
                    <p class="break-all text-sm text-gray-900 dark:text-white">
                      {{ row.original.original_filename || t('artifactVersions.unknown') }}
                    </p>
                    <p class="text-[0.6875rem] text-gray-500 dark:text-gray-400">
                      {{ row.original.file_size === null || row.original.file_size === undefined ? t('artifactVersions.unknown') : formatConsoleBytes(row.original.file_size) }}
                      · {{ row.original.content_type || row.original.file_type || t('artifactVersions.unknown') }}
                    </p>
                    <button
                      v-if="row.original.sha256"
                      type="button"
                      class="cursor-pointer font-mono text-[0.6875rem] text-gray-500 underline decoration-dotted dark:text-gray-400"
                      :title="t('artifactVersions.copyChecksum')"
                      :aria-label="t('artifactVersions.copyChecksum')"
                      @click="copyChecksum(row.original.sha256)"
                    >
                      sha256 {{ row.original.sha256.slice(0, 12) }}
                    </button>
                  </div>
                </template>

                <template #uploaded_at-cell="{ row }">
                  <div
                    class="text-sm text-gray-600 dark:text-gray-300"
                    :class="{ 'opacity-50': isHidden(row.original) }"
                  >
                    <p>{{ row.original.uploaded_by || t('artifactVersions.unknown') }}</p>
                    <p class="text-[0.6875rem]">
                      {{ formatDateTime(row.original.uploaded_at) }}
                    </p>
                  </div>
                </template>

                <template #change_note-cell="{ row }">
                  <div
                    class="min-w-[10rem] max-w-[18rem] whitespace-normal text-sm text-gray-600 dark:text-gray-300"
                    :class="{ 'opacity-50': isHidden(row.original) }"
                  >
                    <p class="break-words">
                      {{ row.original.change_note || '—' }}
                    </p>
                    <p class="text-[0.6875rem] text-gray-500 dark:text-gray-400">
                      {{ t(`artifactVersions.source.${row.original.source}`) }}
                      <template v-if="row.original.identical_to_version">
                        · {{ t('artifactVersions.identical', { version: row.original.identical_to_version }) }}
                      </template>
                    </p>
                  </div>
                </template>

                <template #actions-cell="{ row }">
                  <div
                    v-if="canCurate"
                    class="flex justify-end gap-1"
                  >
                    <UButton
                      v-if="!row.original.is_active && row.original.status === 'available'"
                      color="neutral"
                      variant="outline"
                      size="sm"
                      :loading="busy === `activate:${row.original.version}`"
                      @click="ask('activate', row.original.version)"
                    >
                      {{ t('artifactVersions.makeActive') }}
                    </UButton>
                    <UButton
                      v-if="row.original.status === 'available' && row.original.file_s3_url"
                      color="neutral"
                      variant="ghost"
                      size="sm"
                      icon="i-lucide-download"
                      :title="t('artifactVersions.download')"
                      :aria-label="t('artifactVersions.download')"
                      :loading="busy === `download:${row.original.version}`"
                      @click="download(row.original)"
                    />
                    <UButton
                      v-if="!row.original.is_active && (row.original.status === 'available' || row.original.status === 'failed')"
                      color="error"
                      variant="ghost"
                      size="sm"
                      icon="i-lucide-trash-2"
                      :title="t('artifactVersions.delete')"
                      :aria-label="t('artifactVersions.delete')"
                      @click="ask('delete', row.original.version)"
                    />
                    <UButton
                      v-if="isAdmin && !row.original.is_active && row.original.status !== 'purged' && row.original.status !== 'pending'"
                      color="error"
                      variant="ghost"
                      size="sm"
                      icon="i-lucide-flame"
                      :title="t('artifactVersions.purge')"
                      :aria-label="t('artifactVersions.purge')"
                      @click="ask('purge', row.original.version)"
                    />
                  </div>
                </template>
              </UTable>
            </div>

            <div>
              <h4 class="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
                {{ t('artifactVersions.history.title') }}
              </h4>
              <p
                v-if="historyError"
                class="mb-2 text-sm text-red-500"
              >
                {{ historyError }}
              </p>
              <ConsoleArtifactsHistoryTimeline
                :events="events"
                :total="eventTotal"
                :loading="historyLoading"
                :format-date-time="formatDateTime"
                @more="loadHistory(true)"
              />
            </div>
          </template>

          <UButton
            v-else-if="!loading"
            color="neutral"
            variant="outline"
            icon="i-lucide-refresh-cw"
            @click="load"
          >
            {{ t('artifactVersions.reload') }}
          </UButton>
        </div>
      </UCard>

      <UModal v-model:open="confirm.open">
        <template #content>
          <UCard :ui="{ body: 'p-5 sm:p-6', header: 'p-5 sm:p-6', footer: 'p-5 sm:p-6' }">
            <template #header>
              <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
                {{ t(`artifactVersions.confirm.${confirm.kind}Title`, { version: confirm.version }) }}
              </h3>
            </template>

            <p class="text-sm text-gray-600 dark:text-gray-300">
              {{ t(`artifactVersions.confirm.${confirm.kind}Body`, { version: confirm.version }) }}
            </p>
            <UFormField
              v-if="confirm.kind === 'purge'"
              :label="t('artifactVersions.confirm.type', { text: `v${confirm.version}` })"
              class="mt-4"
            >
              <UInput
                v-model="confirm.typed"
                class="w-full"
                @keydown.enter="runConfirmed"
              />
            </UFormField>

            <template #footer>
              <div class="flex justify-end gap-3">
                <UButton
                  color="neutral"
                  variant="ghost"
                  :disabled="Boolean(busy)"
                  @click="confirm.open = false"
                >
                  {{ t('artifactVersions.cancel') }}
                </UButton>
                <UButton
                  :color="confirm.kind === 'activate' ? 'primary' : 'error'"
                  :disabled="!confirmReady"
                  :loading="Boolean(busy)"
                  @click="runConfirmed"
                >
                  {{ confirm.kind === 'activate' ? t('artifactVersions.makeActive') : confirm.kind === 'purge' ? t('artifactVersions.purge') : t('artifactVersions.delete') }}
                </UButton>
              </div>
            </template>
          </UCard>
        </template>
      </UModal>
    </template>
  </UModal>
</template>
