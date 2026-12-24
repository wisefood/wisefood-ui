import { AuthedApiClient } from './authedApiClient'
import { getWisefoodApiUrl } from '~/utils/runtimeConfig'

/**
 * Data Catalog API (`/dc/api`).
 *
 * Callers get the parsed body as is: the catalog's callers unwrap `result`
 * themselves.
 */
export default new AuthedApiClient(getWisefoodApiUrl, false)
export type { ApiError, RequestOptions } from './authedApiClient'
