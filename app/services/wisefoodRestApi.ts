import { AuthedApiClient } from './authedApiClient'
import { getWisefoodRestApiUrl } from '~/utils/runtimeConfig'

/**
 * WiseFood REST API Service
 * Base URL: https://demo.wisefood-project.eu/rest/api/v1
 * Used for: Households, Members, Profiles
 *
 * Answers come in a `{ help, success, result }` envelope; callers get `result`.
 */
export default new AuthedApiClient(getWisefoodRestApiUrl, true)
export type { ApiError, RequestOptions } from './authedApiClient'
