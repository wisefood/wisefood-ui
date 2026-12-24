import { defineStore } from 'pinia'
import consentApi, { CONSENT_VERSION, type ConsentPurpose } from '~/services/consentApi'
import { useAuthStore } from '~/stores/auth'
import { setAnalyticsAllowed } from '~/utils/analyticsConsent'

interface ConsentState {
  /** true once the consent status is known (server or session cache) */
  loaded: boolean
  loading: boolean
  accepting: boolean
  /** version the user has granted, or null if never granted */
  grantedVersion: string | null
  /** user id the current state was loaded for (guards against user switches) */
  loadedForUserId: string | null
  /**
   * Whether this person has ever answered the analytics question.
   *
   * Distinct from "answered no". Somebody who accepted the banner before
   * analytics attribution was part of it has never been asked, and under
   * opt-in their activity is counted but never attributed — so the console
   * shows sessions beside zero named people. Asking them once fixes that.
   * Somebody who turned it off in their profile HAS answered, and asking
   * again would be nagging them out of a decision they made.
   *
   * Only read on a gateway older than the single consent; the current one
   * answers with the terms version alone, which already covers this.
   */
  analyticsDecided: boolean
  /**
   * Whether the gateway knows the single consent. Off on an older gateway,
   * which cannot store research consent, so the banner does not ask for it.
   */
  unified: boolean
  /**
   * Whether this person agreed to analytics. Nothing in the browser records
   * anything about them until this is true (see `utils/analyticsConsent`).
   */
  analyticsEnabled: boolean
  /** Whether they agreed to research use of their conversations. */
  researchEnabled: boolean
}

/** The one place the browser's tracking switch is thrown. */
function applyAnalytics(state: ConsentState, enabled: boolean) {
  state.analyticsEnabled = enabled
  setAnalyticsAllowed(enabled)
}

// sessionStorage cache so navigations within a session don't refetch or
// flicker the bar; keyed by user id + version so the server stays the
// source of truth on fresh sessions and after a version bump.
const storageKey = (userId: string, version: string) =>
  `wisefood_consent_${userId}_${version}`

export const useConsentStore = defineStore('consent', {
  state: (): ConsentState => ({
    loaded: false,
    loading: false,
    accepting: false,
    grantedVersion: null,
    loadedForUserId: null,
    // Assumed answered until we learn otherwise, so a failed lookup never
    // produces a banner somebody has already dealt with.
    analyticsDecided: true,
    unified: true,
    analyticsEnabled: false,
    researchEnabled: false
  }),

  getters: {
    /**
     * Show the consent bar.
     *
     * Two reasons: the current terms are not granted, or the terms are granted
     * but the analytics question has never been put to this person — which is
     * everybody who accepted before attribution was part of the banner.
     */
    needsConsent: state => state.loaded
      && (state.grantedVersion !== CONSENT_VERSION || !state.analyticsDecided)
  },

  actions: {
    /**
     * Load the consent status for the current user (once per user/session).
     * Safe to call repeatedly; only fetches when the state is stale.
     */
    async initialize() {
      const authStore = useAuthStore()
      const userId = authStore.user?.id
      if (!authStore.isAuthenticated || !userId) return
      if (this.loading) return
      if (this.loaded && this.loadedForUserId === userId) return
      // A different person (or nobody yet): nothing is recorded until their
      // own answer is known, not under the previous person's.
      applyAnalytics(this, false)

      // Fast path: already accepted this version earlier in this session
      // The session cache covers the terms only. It deliberately does not
      // short-circuit the analytics check: the cache was written before that
      // question existed, so trusting it here would hide the bar from exactly
      // the people who still need to see it.
      const cachedTerms = import.meta.client
        && window.sessionStorage.getItem(storageKey(userId, CONSENT_VERSION)) === 'granted'

      this.loading = true
      try {
        // The single consent: one answer says which terms were accepted, and
        // the version alone decides whether to ask — 2.0 covers every purpose.
        const all = cachedTerms ? null : await consentApi.getConsents()
        if (all) {
          this.unified = true
          this.grantedVersion = all.terms.current ? CONSENT_VERSION : all.terms.version
          this.analyticsDecided = true
          this.researchEnabled = Boolean(all.purposes?.research?.enabled)
          applyAnalytics(this, Boolean(all.purposes?.analytics?.enabled))
          if (import.meta.client && all.terms.current) {
            window.sessionStorage.setItem(storageKey(userId, CONSENT_VERSION), 'granted')
          }
          this.loaded = true
          this.loadedForUserId = userId
          return
        }

        if (cachedTerms) {
          this.grantedVersion = CONSENT_VERSION
        } else {
          // A gateway older than the single consent.
          this.unified = false
          const status = await consentApi.getConsent()
          this.grantedVersion = status.granted ? status.version : null
          if (import.meta.client && status.granted && status.version === CONSENT_VERSION) {
            window.sessionStorage.setItem(storageKey(userId, CONSENT_VERSION), 'granted')
          }
        }

        // Only under opt-in. Under opt-out an unanswered question already
        // means "attribute me", so there is nothing to ask about.
        try {
          const analytics = await consentApi.getAnalyticsConsent()
          this.analyticsDecided = analytics.mode !== 'opt_in' || analytics.decided
          applyAnalytics(this, analytics.enabled === true)
        } catch {
          // Unreachable or not deployed: assume answered rather than show a
          // banner we cannot resolve — and record nothing, since we do not
          // know that the answer was yes.
          this.analyticsDecided = true
          applyAnalytics(this, false)
        }

        this.loaded = true
        this.loadedForUserId = userId
      } catch (err) {
        // Keep loaded=false: on transient errors we hide the bar rather than
        // nag a user who may already have consented.
        console.error('[ConsentStore] Failed to load consent status:', err)
      } finally {
        this.loading = false
      }
    },

    /**
     * Accept the current terms, with whichever optional purposes were ticked,
     * and hide the bar.
     *
     * Analytics and research are separate, unticked choices: accepting the
     * service does not agree to either. One call and one transaction on the
     * gateway records the terms and exactly what was chosen. A guest is never
     * asked about research. Each purpose can be changed later from the
     * profile.
     */
    async accept(choices: { analytics?: boolean, research?: boolean } = {}) {
      if (this.accepting) return
      const authStore = useAuthStore()
      const userId = authStore.user?.id
      const purposes: ConsentPurpose[] = []
      if (choices.analytics) purposes.push('analytics')
      if (choices.research && !authStore.isGuest) purposes.push('research')

      this.accepting = true
      try {
        const status = await consentApi.acceptAll(CONSENT_VERSION, purposes)
        this.grantedVersion = CONSENT_VERSION
        this.analyticsDecided = true
        this.researchEnabled = status
          ? Boolean(status.purposes?.research?.enabled)
          : purposes.includes('research')
        applyAnalytics(
          this,
          status ? Boolean(status.purposes?.analytics?.enabled) : purposes.includes('analytics')
        )
        this.loaded = true
        if (userId) {
          this.loadedForUserId = userId
          if (import.meta.client) {
            window.sessionStorage.setItem(storageKey(userId, CONSENT_VERSION), 'granted')
          }
        }
      } catch (err) {
        console.error('[ConsentStore] Failed to record consent:', err)
        throw err
      } finally {
        this.accepting = false
      }
    },

    /**
     * Record an answer given elsewhere (the profile switches), so tracking
     * starts or stops at once rather than at the next page load.
     */
    noteChoice(purpose: ConsentPurpose, enabled: boolean) {
      if (purpose === 'analytics') applyAnalytics(this, enabled)
      else this.researchEnabled = enabled
    },

    reset() {
      this.loaded = false
      this.loading = false
      this.accepting = false
      this.grantedVersion = null
      this.loadedForUserId = null
      this.researchEnabled = false
      applyAnalytics(this, false)
    }
  }
})
