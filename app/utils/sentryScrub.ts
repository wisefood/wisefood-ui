/**
 * What leaves the browser in a Sentry report, and what is cut out first.
 *
 * WiseFood pages hold health data: allergies, conditions, diets, the people
 * in a household, conversations with FoodChat and FoodScholar. An error
 * report needs the stack, the page and the failed request's path; it never
 * needs any of that. So before an event, a transaction or a breadcrumb is
 * sent:
 *
 * - URLs lose their query string and fragment (search terms and allergen
 *   filters travel there), and ids and share tokens in the path become
 *   placeholders;
 * - request bodies, cookies and headers are dropped, and so is the user
 *   (no IP: `sendDefaultPii` is off as well);
 * - Vue component props are dropped (a profile form's props are the
 *   profile);
 * - e-mail addresses in messages become `[email]`;
 * - console breadcrumbs below warning level are dropped: debug logging may
 *   print a username or a payload.
 */

/* Structural types for the parts of Sentry's event we touch; kept local so
   this file does not import Sentry's own types (and with them the SDK). */
interface ScrubbableBreadcrumb {
  category?: string
  level?: string
  message?: string
  data?: Record<string, unknown>
}

interface ScrubbableSpan {
  description?: string
  data?: Record<string, unknown>
}

interface ScrubbableEvent {
  message?: string
  transaction?: string
  user?: unknown
  request?: {
    url?: string
    query_string?: unknown
    data?: unknown
    cookies?: unknown
    headers?: Record<string, string>
    env?: unknown
  }
  exception?: { values?: Array<{ value?: string }> }
  breadcrumbs?: ScrubbableBreadcrumb[]
  contexts?: Record<string, Record<string, unknown> | undefined>
  extra?: Record<string, unknown>
  spans?: ScrubbableSpan[]
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const URL_IN_TEXT = /\bhttps?:\/\/[^\s"'<>)]+/gi

/** Path segments that are credentials: whoever has the URL has the plan. */
const TOKEN_PATHS: Array<[RegExp, string]> = [
  [/(\/shared\/)[^/?#\s]+/g, '$1:token'],
  [/(\/shares\/(?:public\/)?)[^/?#\s]+/g, '$1:token'],
  [/(\/unsubscribe\/)[^/?#\s]+/g, '$1:token']
]

/** A URL without its query, fragment, ids or tokens. Relative URLs stay relative. */
export function scrubUrl(url: string): string {
  if (!url) return url
  let out = url.split(/[?#]/, 1)[0] ?? ''
  for (const [pattern, replacement] of TOKEN_PATHS) out = out.replace(pattern, replacement)
  return out.replace(UUID, ':id')
}

/** Free text (messages, exception values) with URLs scrubbed and e-mail addresses removed. */
export function scrubText(text: string): string {
  if (!text) return text
  return text.replace(URL_IN_TEXT, match => scrubUrl(match)).replace(EMAIL, '[email]')
}

const URL_KEYS = ['url', 'http.url', 'from', 'to']
const DROP_KEYS = ['http.query', 'http.fragment', 'request_body', 'response_body', 'body', 'input']

function scrubData(data?: Record<string, unknown>) {
  if (!data) return
  for (const key of URL_KEYS) {
    if (typeof data[key] === 'string') data[key] = scrubUrl(data[key] as string)
  }
  for (const key of DROP_KEYS) Reflect.deleteProperty(data, key)
}

export function scrubBreadcrumb<T extends ScrubbableBreadcrumb>(breadcrumb: T): T | null {
  if (breadcrumb.category === 'console' && breadcrumb.level !== 'warning' && breadcrumb.level !== 'error') {
    return null
  }
  if (breadcrumb.message) breadcrumb.message = scrubText(breadcrumb.message)
  if (breadcrumb.category === 'console') {
    // The logged arguments themselves: anything at all.
    delete breadcrumb.data
  }
  scrubData(breadcrumb.data)
  return breadcrumb
}

/** For `beforeSend` and `beforeSendTransaction`. */
export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  delete event.user

  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url)
    delete event.request.query_string
    delete event.request.data
    delete event.request.cookies
    delete event.request.env
    const userAgent = event.request.headers?.['User-Agent']
    event.request.headers = userAgent ? { 'User-Agent': userAgent } : {}
  }

  if (event.message) event.message = scrubText(event.message)
  if (event.transaction) event.transaction = scrubUrl(event.transaction)
  for (const value of event.exception?.values ?? []) {
    if (value.value) value.value = scrubText(value.value)
  }

  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map(breadcrumb => scrubBreadcrumb(breadcrumb))
      .filter((breadcrumb): breadcrumb is ScrubbableBreadcrumb => breadcrumb !== null)
  }

  const vue = event.contexts?.vue
  if (vue) delete vue.propsData
  if (event.contexts?.trace) scrubData(event.contexts.trace.data as Record<string, unknown> | undefined)
  if (event.extra) delete event.extra.propsData

  for (const span of event.spans ?? []) {
    if (span.description) {
      // Request spans read "GET /rest/api/v1/…?q=…", relative URL included.
      const request = /^([A-Z]+) (\S+)$/.exec(span.description)
      span.description = request
        ? `${request[1]} ${scrubUrl(request[2] ?? '')}`
        : scrubText(span.description)
    }
    scrubData(span.data)
  }

  return event
}
