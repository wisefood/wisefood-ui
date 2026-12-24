import type { CatalogArtifact } from './catalogApi'
import wisefoodApi from './wisefoodApi'
import { useAuthStore } from '~/stores/auth'
import { fetchWithDeadline, SLOW_REQUEST_TIMEOUT_MS } from '~/utils/requestTimeout'
import { getWisefoodApiUrl } from '~/utils/runtimeConfig'

type UnknownRecord = Record<string, unknown>

export interface ArtifactUploadPayload {
  parentUrn: string
  file: File
  title?: string | null
  description?: string | null
  fileType?: string | null
  language?: string | null
}

export interface ArtifactVersionUploadPayload {
  artifactId: string
  parentUrn: string
  file: File
  changeNote?: string | null
}

interface PresignedArtifactUrlOptions {
  disposition?: 'inline' | 'attachment'
  expiresInSeconds?: number
  filename?: string
  responseContentType?: string
}

function asRecord(value: unknown): UnknownRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  return value as UnknownRecord
}

function asString(value: unknown) {
  return typeof value === 'string' ? value : null
}

function asNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function unwrapArtifactEntity(value: unknown): unknown {
  let current = value
  let changed = true

  while (changed) {
    changed = false
    const record = asRecord(current)

    if (!record) {
      return current
    }

    for (const key of ['artifact', 'item', 'result', 'data']) {
      if (record[key] !== undefined) {
        current = record[key]
        changed = true
        break
      }
    }
  }

  return current
}

function normalizeArtifact(value: unknown): CatalogArtifact {
  const record = asRecord(value) || {}

  return {
    id: asString(record['id']) || '',
    parent_urn: asString(record['parent_urn']) || '',
    title: asString(record['title']) || 'Untitled artifact',
    description: asString(record['description']),
    creator: asString(record['creator']),
    created_at: asString(record['created_at']),
    updated_at: asString(record['updated_at']),
    file_url: asString(record['file_url']) || '',
    file_s3_url: asString(record['file_s3_url']),
    file_type: asString(record['file_type']) || 'application/octet-stream',
    file_size: asNumber(record['file_size']),
    language: asString(record['language'])
  }
}

async function parseApiError(response: Response) {
  try {
    const payload = await response.json()
    // The catalog answers `{ error: { detail } }`; a bare `detail` is FastAPI's own.
    const detail = asRecord(asRecord(payload)?.['error'])?.['detail'] ?? asRecord(payload)?.['detail']

    if (typeof detail === 'string' && detail.trim()) {
      return detail
    }

    if (Array.isArray(detail)) {
      const messages = detail
        .map(item => {
          const record = asRecord(item)
          return typeof record?.['msg'] === 'string' ? record['msg'] : null
        })
        .filter((item): item is string => Boolean(item))

      if (messages.length) {
        return messages.join(' ')
      }
    }

    return `API request failed with status ${response.status}`
  } catch {
    const payload = await response.text()
    return payload.trim() || `API request failed with status ${response.status}`
  }
}

async function parseJsonPayload(response: Response) {
  const contentType = response.headers.get('content-type')

  if (!contentType || !contentType.includes('application/json')) {
    return null
  }

  return response.json()
}

function extractPresignedUrl(payload: unknown) {
  const root = asRecord(payload)

  const directUrl = asString(root?.['url'])
    || asString(root?.['presigned_url'])
    || asString(root?.['presignedUrl'])

  if (directUrl) {
    return directUrl
  }

  const result = asRecord(root?.['result'])
  const nestedUrl = asString(result?.['url'])
    || asString(result?.['presigned_url'])
    || asString(result?.['presignedUrl'])

  if (nestedUrl) {
    return nestedUrl
  }

  throw new Error('Presigned artifact URL missing from response')
}

export function hasS3Backing(artifact: Pick<CatalogArtifact, 'file_s3_url'> | null | undefined) {
  return Boolean(artifact?.file_s3_url)
}

export async function getArtifactPresignedUrl(
  artifact: Pick<CatalogArtifact, 'id' | 'file_s3_url'>,
  _options: PresignedArtifactUrlOptions = {}
) {
  if (!artifact.id) {
    throw new Error('Artifact identifier is required to request a presigned URL')
  }

  if (!artifact.file_s3_url) {
    throw new Error('Artifact does not have an object storage reference')
  }

  const payload = await wisefoodApi.get<unknown>(`/v1/artifacts/${encodeURIComponent(artifact.id)}/presign`)
  return extractPresignedUrl(payload)
}

async function ensureAccessToken() {
  const authStore = useAuthStore()
  let token = authStore.getToken()

  if (!token) {
    const refreshed = await authStore.refreshToken()
    token = refreshed ? authStore.getToken() : undefined
  }

  if (!token) {
    throw new Error('No authentication token available')
  }

  return token
}

/**
 * The token to retry with after a 401: a freshly forced one. Throws when
 * there is none — the session ended (the store has signed the person out)
 * or a guest token cannot be refreshed. A 401 alone signs nobody out.
 */
async function tokenAfterUnauthorized(usedToken: string): Promise<string> {
  const authStore = useAuthStore()
  const outcome = await authStore.recoverFromUnauthorized(usedToken)
  const token = outcome === 'retry' ? authStore.getToken() : undefined
  if (!token) {
    throw new Error('Authentication expired')
  }
  return token
}

// The deadlines cover the wait for the response to start, not the transfer.
async function fetchArtifactResponse(artifactId: string, token: string, version?: number) {
  const query = version ? `?version=${version}` : ''
  return fetchWithDeadline(`${getWisefoodApiUrl()}/v1/artifacts/${encodeURIComponent(artifactId)}/download${query}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`
    }
  }, SLOW_REQUEST_TIMEOUT_MS)
}

export async function fetchCatalogArtifactDownloadResponse(artifactId: string, version?: number) {
  let token = await ensureAccessToken()
  let response = await fetchArtifactResponse(artifactId, token, version)

  if (response.status === 401) {
    token = await tokenAfterUnauthorized(token)

    response = await fetchArtifactResponse(artifactId, token, version)
  }

  return response
}

async function uploadArtifactRequest(formData: FormData, token: string) {
  // The server answers once the whole file is stored, so allow for a slow uplink.
  return fetchWithDeadline(`${getWisefoodApiUrl()}/v1/artifacts/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  }, 5 * 60_000)
}

function buildArtifactUploadFormData(payload: ArtifactUploadPayload, includeFileType = true) {
  const formData = new FormData()

  formData.append('file', payload.file)
  formData.append('parent_urn', payload.parentUrn)

  if (payload.title?.trim()) {
    formData.append('title', payload.title.trim())
  }

  if (payload.description?.trim()) {
    formData.append('description', payload.description.trim())
  }

  if (includeFileType && payload.fileType?.trim()) {
    formData.append('file_type', payload.fileType.trim())
  }

  if (payload.language?.trim()) {
    formData.append('language', payload.language.trim())
  }

  return formData
}

export async function uploadCatalogArtifact(payload: ArtifactUploadPayload): Promise<CatalogArtifact> {
  let token = await ensureAccessToken()
  const formData = buildArtifactUploadFormData(payload)

  let response = await uploadArtifactRequest(formData, token)

  if (response.status === 401) {
    token = await tokenAfterUnauthorized(token)

    response = await uploadArtifactRequest(formData, token)
  }

  if (!response.ok && payload.fileType?.trim() && [400, 422].includes(response.status)) {
    const fallbackFormData = buildArtifactUploadFormData(payload, false)
    response = await uploadArtifactRequest(fallbackFormData, token)

    if (response.status === 401) {
      token = await tokenAfterUnauthorized(token)

      response = await uploadArtifactRequest(fallbackFormData, token)
    }
  }

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  const json = await parseJsonPayload(response)
  return normalizeArtifact(unwrapArtifactEntity(json))
}

/**
 * A new version of an existing artifact. Whether it became active is the
 * catalog's decision, readable from the two version numbers it answers with.
 */
export async function uploadArtifactVersion(payload: ArtifactVersionUploadPayload) {
  let token = await ensureAccessToken()
  const formData = new FormData()

  formData.append('file', payload.file)
  formData.append('parent_urn', payload.parentUrn)
  formData.append('artifact_id', payload.artifactId)

  if (payload.changeNote?.trim()) {
    formData.append('change_note', payload.changeNote.trim())
  }

  let response = await uploadArtifactRequest(formData, token)

  if (response.status === 401) {
    token = await tokenAfterUnauthorized(token)
    response = await uploadArtifactRequest(formData, token)
  }

  if (!response.ok) {
    throw Object.assign(new Error(), {
      status: response.status,
      detail: await parseApiError(response)
    })
  }

  const record = asRecord(unwrapArtifactEntity(await parseJsonPayload(response)))

  return {
    id: asString(record?.['id']),
    activeVersion: asNumber(record?.['active_version']),
    latestVersion: asNumber(record?.['latest_version'])
  }
}
