import { sentryFeedbackOptions } from './app/utils/sentryFeedback'
import { getClientRelease, getSentryDsn, isSentryEnabled } from './app/utils/runtimeConfig'
import { isClickmapBackdrop } from './app/utils/clickmapBackdrop'
import { scrubBreadcrumb, scrubEvent } from './app/utils/sentryScrub'

const sentryDsn = getSentryDsn()

/*
 * Error reports only, scrubbed before they leave (app/utils/sentryScrub.ts).
 *
 * Session Replay is not started here. It used to record 5% of all sessions
 * and every session with an error, with all text unmasked, before anyone was
 * asked: names, ages, allergies, conditions and whole conversations, sent to
 * a third party. It is now off unless the deployment turns it on
 * (SENTRY_REPLAY_ENABLED), and even then it starts only for a signed-in
 * person who allowed analytics, fully masked (app/plugins/07.sentry-replay.client.ts).
 *
 * Not behind a click map: it would report an expert's look at a map as a
 * visitor's session on that page.
 */
if (isSentryEnabled() && sentryDsn && !isClickmapBackdrop()) {
  const Sentry = await import('@sentry/nuxt')

  Sentry.init({
    dsn: sentryDsn,
    environment: import.meta.env.MODE,
    release: getClientRelease() || undefined,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.feedbackIntegration(sentryFeedbackOptions)
    ],
    tracesSampleRate: 0.2,
    // Read by the replay integration if the consent plugin adds it later.
    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,
    // No IP address, no cookies, no user, no component props.
    sendDefaultPii: false,
    attachProps: false,
    beforeSend: event => scrubEvent(event),
    beforeSendTransaction: event => scrubEvent(event),
    beforeBreadcrumb: breadcrumb => scrubBreadcrumb(breadcrumb)
  })

  window.__WISEFOOD_SENTRY__ = Sentry
}
