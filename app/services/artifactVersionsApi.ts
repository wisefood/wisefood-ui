/**
 * Versions, history and derived data of a catalog artifact
 * (`/dc/api/v1/artifacts/{id}/...`). Upload and download of the files
 * themselves live in `objectStorageApi`, with the other multipart calls.
 *
 * No activation or deletion rules are repeated here: the catalog decides, and
 * a 403 or 409 carries the sentence to show.
 */
import wisefoodApi from './wisefoodApi'

export type ArtifactVersionStatus = 'pending' | 'available' | 'failed' | 'deleted' | 'purged'

export interface ArtifactVersion {
  version: number
  status: ArtifactVersionStatus
  is_active?: boolean | null
  file_s3_url?: string | null
  file_type?: string | null
  content_type?: string | null
  file_size?: number | null
  sha256?: string | null
  original_filename?: string | null
  source: 'upload' | 'import' | 'url' | 'migration'
  change_note?: string | null
  identical_to_version?: number | null
  uploaded_by?: string | null
  uploaded_at?: string | null
}

export interface ArtifactEvent {
  id: string
  event: string
  version?: number | null
  previous_version?: number | null
  actor?: string | null
  at: string
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
  note?: string | null
}

export interface ArtifactHistory {
  total: number
  results: ArtifactEvent[]
}

export interface ArtifactDerived {
  textbook_passages?: {
    total: number
    from_other_versions: number
  }
  guideline_source_refs?: {
    guidelines_citing_other_versions: number
    guideline_ids: string[]
  }
}

interface Envelope<T> {
  result: T
}

const artifactPath = (id: string) => `/v1/artifacts/${encodeURIComponent(id)}`

export async function listArtifactVersions(id: string): Promise<ArtifactVersion[]> {
  const payload = await wisefoodApi.get<Envelope<ArtifactVersion[]>>(`${artifactPath(id)}/versions`)
  return [...payload.result].sort((left, right) => right.version - left.version)
}

export async function getArtifactHistory(id: string, limit: number, offset = 0): Promise<ArtifactHistory> {
  const payload = await wisefoodApi.get<Envelope<ArtifactHistory>>(`${artifactPath(id)}/history`, {
    params: { limit, offset }
  })
  return payload.result
}

export async function getArtifactDerived(id: string): Promise<ArtifactDerived> {
  const payload = await wisefoodApi.get<Envelope<ArtifactDerived>>(`${artifactPath(id)}/derived`)
  return payload.result
}

export async function activateArtifactVersion(id: string, version: number): Promise<void> {
  await wisefoodApi.post(`${artifactPath(id)}/versions/${version}/activate`)
}

export async function deleteArtifactVersion(id: string, version: number, purge = false): Promise<void> {
  await wisefoodApi.delete(`${artifactPath(id)}/versions/${version}`, {
    params: { purge: purge || undefined }
  })
}

/** The HTTP status and the catalog's own sentence, from either transport. */
export function describeCatalogError(error: unknown): { status: number | null, detail: string | null } {
  const value = error as {
    status?: number
    data?: { error?: { detail?: unknown }, detail?: unknown }
    detail?: unknown
  } | null
  const detail = value?.data?.error?.detail ?? value?.data?.detail ?? value?.detail

  return {
    status: typeof value?.status === 'number' ? value.status : null,
    detail: typeof detail === 'string' && detail.trim() ? detail : null
  }
}
