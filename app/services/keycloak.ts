import Keycloak from 'keycloak-js'
import type { KeycloakConfig, KeycloakInitOptions } from 'keycloak-js'

// Check if keycloak debug logging is enabled
const isDebugEnabled = (): boolean => {
  if (typeof window === 'undefined') return false
  // Check for runtime config first, then fall back to import.meta.env
  const runtimeConfig = (window as any).__RUNTIME_CONFIG__
  if (runtimeConfig?.keycloakDebug !== undefined) {
    return runtimeConfig.keycloakDebug === true || runtimeConfig.keycloakDebug === 'true'
  }
  return import.meta.env.VITE_KEYCLOAK_DEBUG === 'true'
}

const log = (...args: unknown[]) => {
  if (isDebugEnabled()) {
    console.log(...args)
  }
}

const warn = (...args: unknown[]) => {
  if (isDebugEnabled()) {
    console.warn(...args)
  }
}

// Locales the Nuxt app offers; kept in step with app/plugins/i18n.ts. The realm
// must also list these in supportedLocales or Keycloak ignores the hint.
const SUPPORTED_LOCALES = ['en', 'hu', 'sl']

/**
 * The language the user picked in the app, read from the same cookie the i18n
 * plugin writes.
 *
 * Without this Keycloak picks its own language from Accept-Language or the
 * realm default, so choosing Slovenščina in the app and then hitting Register
 * lands you on an English registration form.
 */
const getUiLocale = (): string | undefined => {
  if (typeof document === 'undefined') return undefined

  const match = document.cookie.match(/(?:^|;\s*)wisefood_locale=([^;]*)/)
  if (!match?.[1]) return undefined

  const locale = decodeURIComponent(match[1]).trim()
  return SUPPORTED_LOCALES.includes(locale) ? locale : undefined
}

/**
 * A token refresh that failed without Keycloak saying the session is over:
 * no network yet after a laptop wakes, a phone between networks, a gateway
 * hiccup. The session is still alive and the next attempt will likely work,
 * so callers fail the request at hand rather than signing the person out —
 * which would also end the session at Keycloak and throw away "Remember me".
 */
export class TokenRefreshUnavailableError extends Error {
  constructor(cause: unknown) {
    super('Could not reach the sign-in server to refresh the session', { cause })
    this.name = 'TokenRefreshUnavailableError'
  }
}

class KeycloakAuthService {
  private keycloak: Keycloak | null = null
  private initPromise: Promise<boolean> | null = null
  private silentCheckDisabled = false
  private refreshTimer: ReturnType<typeof setInterval> | null = null
  private refreshListenersInstalled = false

  private getKeycloak(): Keycloak {
    if (!this.keycloak) {
      const config = this.getConfig()
      this.keycloak = new Keycloak(config)
    }
    return this.keycloak
  }

  private getConfig(): KeycloakConfig {
    // First try to get from window.__RUNTIME_CONFIG__ (injected at container startup)
    if (typeof window !== 'undefined' && (window as any).__RUNTIME_CONFIG__) {
      const runtimeConfig = (window as any).__RUNTIME_CONFIG__
      return {
        url: runtimeConfig.keycloakUrl,
        realm: runtimeConfig.keycloakRealm,
        clientId: runtimeConfig.keycloakClientId,
      }
    }

    // Fallback to Nuxt runtime config (for local development)
    const config = useRuntimeConfig().public
    return {
      url: config.keycloakUrl as string,
      realm: config.keycloakRealm as string,
      clientId: config.keycloakClientId as string,
    }
  }

  private hasWebCrypto(): boolean {
    return typeof window !== 'undefined' && !!window.crypto && !!window.crypto.subtle
  }

  private is3pCookieTimeout(error: unknown): boolean {
    return error instanceof Error && error.message.includes('3rd party check iframe message')
  }

  private getBaseUrl(): string {
    const baseUrl = useRuntimeConfig().app.baseURL || '/'
    if (!baseUrl.startsWith('/')) return `/${baseUrl}`
    return baseUrl
  }

  private withBaseUrl(path: string): string {
    const baseUrl = this.getBaseUrl()
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    const normalizedPath = path.startsWith('/') ? path : `/${path}`
    const baseNoTrailing = normalizedBase.replace(/\/$/, '')

    if (baseUrl !== '/' && (normalizedPath === baseUrl || normalizedPath === baseNoTrailing || normalizedPath.startsWith(normalizedBase))) {
      return normalizedPath
    }

    if (baseUrl === '/') return normalizedPath

    return `${normalizedBase}${normalizedPath.replace(/^\/+/, '')}`
  }

  // Helper to create absolute URL
  private getAbsoluteUrl(path: string): string {
    if (typeof window === 'undefined') return path
    
    // If it's already absolute, return as is
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path
    }
    
    // Make it absolute
    const origin = window.location.origin
    const fullPath = this.withBaseUrl(path)
    return `${origin}${fullPath}`
  }

  async init(): Promise<boolean> {
    // If already initialized and authenticated, verify token is still valid
    if (this.initPromise && this.keycloak?.authenticated) {
      try {
        // Try to refresh token to ensure it's still valid
        await this.keycloak.updateToken(5)
        log('[Keycloak] Already initialized and authenticated')
        return true
      } catch (error) {
        warn('[Keycloak] Token validation failed, re-initializing:', error)
        // Reset and re-initialize
        this.keycloak = null
        this.initPromise = null
      }
    }

    if (this.initPromise) return this.initPromise

    this.initPromise = (async () => {
      try {
        let kc = this.getKeycloak()

        log('[Keycloak] Starting initialization...')
        log('[Keycloak] Config:', this.getConfig())

        if (!this.silentCheckDisabled) {
          log('[Keycloak] Silent check SSO URL:', this.getAbsoluteUrl('/silent-check-sso.html'))
        }

        const initOptions: KeycloakInitOptions = {
          pkceMethod: this.hasWebCrypto() ? 'S256' : undefined,
          checkLoginIframe: false,
          enableLogging: true,
          silentCheckSsoFallback: false,
          messageReceiveTimeout: 5000,
        }

        if (!this.silentCheckDisabled) {
          initOptions.onLoad = 'check-sso'
          initOptions.silentCheckSsoRedirectUri = this.getAbsoluteUrl('/silent-check-sso.html')
        }

        let authenticated: boolean
        try {
          authenticated = await kc.init(initOptions)
        } catch (error) {
          if (!this.silentCheckDisabled && this.is3pCookieTimeout(error)) {
            warn('[Keycloak] 3rd-party cookie check timed out; disabling silent SSO for this session.')
            this.silentCheckDisabled = true
            this.keycloak = null
            kc = this.getKeycloak()
            authenticated = await kc.init({
              ...initOptions,
              onLoad: undefined,
              silentCheckSsoRedirectUri: undefined,
            })
          } else {
            throw error
          }
        }

        log('[Keycloak] Initialization complete. Authenticated:', authenticated)

        if (authenticated) {
          log('[Keycloak] User info:', this.getUserInfo())
          log('[Keycloak] Token expires in:', kc.tokenParsed?.exp ?
            new Date(kc.tokenParsed.exp * 1000).toLocaleString() : 'unknown')
          this.setupTokenRefresh()
        } else {
          log('[Keycloak] Not authenticated - no valid SSO session found')
        }

        return authenticated
      } catch (error) {
        console.error('[Keycloak] Init failed:', error)
        return false
      }
    })()

    return this.initPromise
  }

  /**
   * Whether a failed refresh means the session is over.
   *
   * keycloak-js clears its tokens itself when the token endpoint answers 400
   * (invalid_grant: the session expired or was ended), and `updateToken`
   * throws when there is no refresh token at all. Anything else — a fetch
   * that never got an answer, a 5xx from the gateway — says nothing about
   * the session.
   */
  private sessionRejected(error: unknown): boolean {
    const status = (error as { response?: { status?: number } } | null)?.response?.status
    return !this.keycloak?.refreshToken || status === 400 || status === 401
  }

  /**
   * Keep the access token fresh while the page is open.
   *
   * Only a session Keycloak has rejected signs the person out. A refresh
   * that fails for any other reason is tried again on the next tick, as soon
   * as the browser is back online, and when the tab becomes visible again
   * (a laptop waking up fires the timer before the Wi-Fi is back).
   */
  private setupTokenRefresh(): void {
    const tick = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      const kc = this.keycloak
      if (!kc?.authenticated) return
      try {
        const refreshed = await kc.updateToken(70)
        if (!refreshed) warn('[Keycloak] Token not refreshed')
      } catch (error) {
        if (this.sessionRejected(error)) {
          console.error('[Keycloak] Session ended at the server; signing out:', error)
          if (this.refreshTimer) clearInterval(this.refreshTimer)
          this.refreshTimer = null
          this.logout()
          return
        }
        warn('[Keycloak] Token refresh failed, will retry:', error)
      }
    }

    if (this.refreshTimer) clearInterval(this.refreshTimer)
    this.refreshTimer = setInterval(tick, 60_000)

    if (!this.refreshListenersInstalled && typeof window !== 'undefined') {
      this.refreshListenersInstalled = true
      window.addEventListener('online', () => { void tick() })
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void tick()
      })
    }
  }

  login(redirectUri?: string): void {
    const absoluteUrl = redirectUri
      ? this.getAbsoluteUrl(redirectUri)
      : this.getAbsoluteUrl('/profiles')

    const locale = getUiLocale()
    log('[Keycloak] Login with redirect:', absoluteUrl, 'locale:', locale ?? '(realm default)')

    this.getKeycloak().login({
      redirectUri: absoluteUrl,
      ...(locale ? { locale } : {}),
    })
  }

  logout(redirectUri?: string): void {
    const absoluteUrl = redirectUri 
      ? this.getAbsoluteUrl(redirectUri) 
      : this.getAbsoluteUrl('/login')
    
    log('[Keycloak] Logout with redirect:', absoluteUrl)
    
    this.getKeycloak().logout({
      redirectUri: absoluteUrl,
    })
  }

  register(redirectUri?: string): void {
    const absoluteUrl = redirectUri
      ? this.getAbsoluteUrl(redirectUri)
      : this.getAbsoluteUrl('/profiles')

    const locale = getUiLocale()
    log('[Keycloak] Register with redirect:', absoluteUrl, 'locale:', locale ?? '(realm default)')

    const kc = this.getKeycloak()
    kc.register({
      redirectUri: absoluteUrl,
      ...(locale ? { locale } : {}),
    })
  }

  /**
   * Make sure the access token is good for at least another 70 seconds,
   * refreshing it if it is not.
   *
   * Resolves `true` while the session is usable — whether or not a refresh
   * was needed — and `false` only when Keycloak rejected the session (callers
   * sign out on `false`). Throws `TokenRefreshUnavailableError` when the
   * sign-in server could not be reached: the session may well be fine, so the
   * caller should fail the request, not sign anyone out.
   *
   * It used to pass `updateToken`'s own answer on, and that answer is `false`
   * when the token simply did not need refreshing. Every API client read that
   * `false` as "session over" and signed the person out of Keycloak, so a
   * single 401 from the gateway while the token was still valid ended the SSO
   * session of whoever made a request at that moment.
   */
  async refreshToken(): Promise<boolean> {
    try {
      await this.getKeycloak().updateToken(70)
      return true
    } catch (error) {
      if (this.sessionRejected(error)) {
        console.error(error)
        return false
      }
      throw new TokenRefreshUnavailableError(error)
    }
  }

  /**
   * Fetch a new access token now, whatever the current one's expiry says.
   *
   * For a request the API refused with 401: the token may have been revoked
   * or issued by a key the gateway no longer trusts, and its `exp` says
   * nothing about that. Same answers as `refreshToken()`: `true` with a fresh
   * token in hand, `false` when Keycloak ended the session, and
   * `TokenRefreshUnavailableError` when it could not be asked.
   */
  async forceRefreshToken(): Promise<boolean> {
    try {
      await this.getKeycloak().updateToken(-1)
      return true
    } catch (error) {
      if (this.sessionRejected(error)) {
        console.error(error)
        return false
      }
      throw new TokenRefreshUnavailableError(error)
    }
  }

  isAuthenticated(): boolean {
    return this.keycloak?.authenticated ?? false
  }

  getToken(): string | undefined {
    return this.keycloak?.token
  }

  getRefreshToken(): string | undefined {
    return this.keycloak?.refreshToken
  }

  getTokenParsed(): Keycloak.KeycloakTokenParsed | undefined {
    return this.keycloak?.tokenParsed
  }

  getUserInfo(): { id: string; username?: string; email?: string; name?: string; given_name?: string; family_name?: string; roles: string[] } | null {
    const parsed = this.keycloak?.tokenParsed
    if (!parsed) return null
    return {
      id: parsed.sub || '',
      username: parsed.preferred_username,
      email: parsed.email,
      name: parsed.name,
      given_name: parsed.given_name,
      family_name: parsed.family_name,
      roles: parsed.realm_access?.roles ?? [],
    }
  }
}

export default new KeycloakAuthService()