import { watch } from 'vue'
import consentApi from '~/services/consentApi'
import { useAuthStore } from '~/stores/auth'
import { useConsentStore } from '~/stores/consent'
import { isClickmapBackdrop } from '~/utils/clickmapBackdrop'
import { isSentryReplayEnabled } from '~/utils/runtimeConfig'

/**
 * Sentry Session Replay, and only with consent.
 *
 * A replay is a recording of the page: on WiseFood that is health data. So it
 * runs only when all of these hold:
 * - the deployment turned it on (SENTRY_REPLAY_ENABLED=true; off by default);
 * - somebody is signed in with a real account (never a guest: a booth visitor
 *   was promised their data expires);
 * - that person accepted the current terms and allows analytics, read from
 *   `/users/me/consents` (`terms.current && purposes.analytics.enabled`).
 *
 * And then it records everything masked: all text, all inputs, all media.
 * It stops on sign-out and when the answer changes to no; a withdrawal made
 * on the profile page takes effect at the next page load.
 *
 * Reads consent through the consent API as it stands today. If the consent
 * flow changes shape, `replayAllowed` is the one place to follow it.
 */
export default defineNuxtPlugin(() => {
  if (!isSentryReplayEnabled() || isClickmapBackdrop()) return
  const Sentry = window.__WISEFOOD_SENTRY__
  if (!Sentry) return

  const auth = useAuthStore()
  const consent = useConsentStore()
  let integrated = false
  let generation = 0

  async function replayAllowed(): Promise<boolean> {
    if (!auth.isAuthenticated || auth.isGuest || !auth.user?.id) return false
    try {
      const consents = await consentApi.getConsents()
      return Boolean(consents?.terms.current && consents.purposes.analytics.enabled)
    } catch {
      return false
    }
  }

  async function update() {
    const asked = ++generation
    const allowed = await replayAllowed()
    if (asked !== generation || !Sentry) return

    if (allowed) {
      if (!integrated) {
        Sentry.addIntegration(Sentry.replayIntegration({
          maskAllText: true,
          maskAllInputs: true,
          blockAllMedia: true
        }))
        integrated = true
      } else {
        Sentry.getReplay()?.start()
      }
      return
    }

    await Sentry.getReplay()?.stop()
  }

  watch(
    () => [auth.user?.id ?? null, auth.isGuest, consent.grantedVersion],
    () => { void update() },
    { immediate: true }
  )
})
