import { useAuthStore } from '~/stores/auth'
import { analyticsHeaders } from '~/composables/useAnalyticsSession'
import {
  DEFAULT_READ_TIMEOUT_MS,
  DEFAULT_WRITE_TIMEOUT_MS,
  requestTimeoutError,
  startDeadline,
  type Deadline
} from '~/utils/requestTimeout'

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>
  /**
   * Milliseconds before the call gives up with a 408 `TIMEOUT` error; 0 for
   * no deadline. Defaults to 30 s for reads and deletes and 60 s for writes.
   * For the stream methods it covers the wait for the response to start, not
   * the stream itself.
   */
  timeoutMs?: number
}

interface ApiError {
  message: string
  status: number
  data?: unknown
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const defaultTimeout = (method: Method) =>
  method === 'GET' || method === 'DELETE' ? DEFAULT_READ_TIMEOUT_MS : DEFAULT_WRITE_TIMEOUT_MS

/**
 * An authenticated JSON client for one of the WiseFood APIs.
 *
 * Both shared clients (`wisefoodRestApi` for the gateway, `wisefoodApi` for
 * the Data Catalog) are instances of this, so the token handling, the 401
 * retry and the deadline live in one place instead of two copies that drift.
 */
export class AuthedApiClient {
  constructor(
    private readonly getBaseUrl: () => string,
    /** Whether to unwrap the gateway's `{ help, success, result }` envelope. */
    private readonly unwrapResult: boolean
  ) {}

  /**
   * Gets the authorization header with Keycloak JWT token
   */
  private getAuthHeaders(): HeadersInit {
    const authStore = useAuthStore()
    const token = authStore.getToken()

    if (!token) {
      throw new Error('No authentication token available')
    }

    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      // Which visit and which client this request belongs to. Never identity —
      // the bearer token is the only thing allowed to say who the caller is.
      ...analyticsHeaders()
    }
  }

  /**
   * Builds URL with query parameters
   */
  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean | undefined>): string {
    const url = new URL(`${this.getBaseUrl()}${endpoint}`)

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, String(value))
        }
      })
    }

    return url.toString()
  }

  /**
   * Send one request, with a deadline and the one retry a 401 earns.
   *
   * On 401 the auth store forces a token refresh and the request is repeated
   * once with the new token. Only a refresh that Keycloak itself refuses signs
   * the person out; a 401 on its own never does (see
   * `recoverFromUnauthorized`). The deadline is returned still running so the
   * caller decides when it ends: after the body for JSON, after the headers
   * for a stream.
   */
  private async send(
    method: Method,
    endpoint: string,
    options: RequestOptions,
    body?: BodyInit,
    accept?: string
  ): Promise<{ response: Response, signedOut: boolean, deadline: Deadline, timeoutMs: number }> {
    const { params, timeoutMs: requestedTimeout, ...fetchOptions } = options
    const url = this.buildUrl(endpoint, params)
    const timeoutMs = requestedTimeout ?? defaultTimeout(method)
    const deadline = startDeadline(timeoutMs, fetchOptions.signal)
    const authStore = useAuthStore()

    // `...fetchOptions` goes FIRST: spread after `headers` it replaced the
    // whole merged object, so any caller passing its own headers silently
    // dropped Authorization along with everything else.
    const doFetch = () => fetch(url, {
      ...fetchOptions,
      method,
      headers: {
        ...this.getAuthHeaders(),
        ...(accept ? { Accept: accept } : {}),
        ...fetchOptions.headers
      },
      body,
      signal: deadline.signal
    })

    try {
      const usedToken = authStore.getToken()
      let response = await doFetch()
      let signedOut = false

      if (response.status === 401) {
        const outcome = await authStore.recoverFromUnauthorized(usedToken)
        if (outcome === 'retry') {
          response = await doFetch()
        } else {
          signedOut = outcome === 'signed-out'
        }
      }

      return { response, signedOut, deadline, timeoutMs }
    } catch (error) {
      deadline.clear()
      if (deadline.timedOut()) throw requestTimeoutError(timeoutMs)
      throw error
    }
  }

  /** Read an error response once, as JSON when it parses and as text otherwise. */
  private async readErrorBody(response: Response): Promise<unknown> {
    // Read once, parse after. `json()` consumes the body even when it fails,
    // so falling back to `text()` on a gateway's HTML 502 page threw "body
    // stream already read" — a TypeError with no status, which callers
    // could no longer tell apart from a bug, and the consent banner could
    // not even say the request had failed.
    try {
      const text = await response.text()
      try {
        return JSON.parse(text)
      } catch {
        return text
      }
    } catch {
      return null
    }
  }

  private async toApiError(response: Response, signedOut: boolean): Promise<ApiError> {
    return {
      message: signedOut
        ? 'Authentication failed. Please log in again.'
        : `API request failed with status ${response.status}`,
      status: response.status,
      data: await this.readErrorBody(response)
    }
  }

  /** A JSON request: the deadline covers the whole body, not just the headers. */
  private async request<T>(method: Method, endpoint: string, options: RequestOptions, data?: unknown): Promise<T> {
    const body = data ? JSON.stringify(data) : undefined
    const { response, signedOut, deadline, timeoutMs } = await this.send(method, endpoint, options, body)
    try {
      return await this.handleResponse<T>(response, signedOut)
    } catch (error) {
      if (deadline.timedOut()) throw requestTimeoutError(timeoutMs)
      throw error
    } finally {
      deadline.clear()
    }
  }

  /**
   * Handles API response and errors
   */
  private async handleResponse<T>(response: Response, signedOut: boolean): Promise<T> {
    if (!response.ok) {
      throw await this.toApiError(response, signedOut)
    }

    // Handle empty responses
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      return undefined as T
    }

    // API returns { help, success, result } wrapper - extract result
    const json = await response.json()
    if (this.unwrapResult && json && typeof json === 'object' && 'result' in json) {
      return json.result as T
    }
    return json as T
  }

  /**
   * A streaming request: the deadline covers the wait for the response to
   * start. Once the headers are in, the stream runs as long as it runs and
   * only the caller's own signal can end it.
   */
  private async stream(method: Method, endpoint: string, options: RequestOptions, data?: unknown): Promise<Response> {
    const body = data ? JSON.stringify(data) : undefined
    const { response, signedOut, deadline } = await this.send(method, endpoint, options, body, 'text/event-stream')
    deadline.clear()

    if (!response.ok || !response.body) {
      throw await this.toApiError(response, signedOut)
    }

    return response
  }

  /**
   * Makes an authenticated GET request
   */
  async get<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>('GET', endpoint, options)
  }

  /**
   * Makes an authenticated POST request
   */
  async post<T, D = unknown>(endpoint: string, data?: D, options: RequestOptions = {}): Promise<T> {
    return this.request<T>('POST', endpoint, options, data)
  }

  /**
   * Makes an authenticated POST request and returns the raw streaming
   * Response (used for Server-Sent Events, e.g. FoodScholar's streaming QA).
   *
   * Unlike post(), the body is NOT consumed here — no envelope unwrapping,
   * no .json(). The caller reads `response.body` incrementally. Auth and the
   * one-shot 401 retry are the same as every other call; EventSource cannot
   * be used because it cannot carry the Authorization header.
   */
  async postStream<D = unknown>(endpoint: string, data?: D, options: RequestOptions = {}): Promise<Response> {
    return this.stream('POST', endpoint, options, data)
  }

  /**
   * Makes an authenticated GET request and returns the raw streaming Response.
   *
   * The GET twin of postStream(), for streams whose whole input fits in a
   * query string — the knowledge graph's `/graph/stream`, where the filter set
   * IS the request. Same reason EventSource is not used: it cannot carry an
   * Authorization header, and it reconnects on its own, which for a stream
   * that replays a whole graph means redrawing it from scratch on a blip.
   *
   * `options.signal` is the one that matters here. A graph stream is long, and
   * the caller aborts it whenever the filters change or the view unmounts;
   * without that the old stream keeps pushing nodes into a view that has moved
   * on, and two streams race to draw different graphs.
   */
  async getStream(endpoint: string, options: RequestOptions = {}): Promise<Response> {
    return this.stream('GET', endpoint, options)
  }

  /**
   * Makes an authenticated PUT request
   */
  async put<T, D = unknown>(endpoint: string, data?: D, options: RequestOptions = {}): Promise<T> {
    return this.request<T>('PUT', endpoint, options, data)
  }

  /**
   * Makes an authenticated PATCH request
   */
  async patch<T, D = unknown>(endpoint: string, data?: D, options: RequestOptions = {}): Promise<T> {
    return this.request<T>('PATCH', endpoint, options, data)
  }

  /**
   * Makes an authenticated DELETE request
   */
  async delete<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>('DELETE', endpoint, options)
  }
}

export type { ApiError, RequestOptions }
