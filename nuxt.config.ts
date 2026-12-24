import { resolve } from 'node:path'
import { assertNoCommercialFonts } from './scripts/commercial-fonts-guard.mjs'

const sentryDsn = process.env.NUXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || ''
const sentryEnabledSetting = process.env.SENTRY_ENABLED
const isDevCommand = process.env.npm_lifecycle_event === 'dev' || process.argv.includes('dev')
const isSentryEnabled = sentryEnabledSetting === 'true' || (sentryEnabledSetting !== 'false' && !isDevCommand)
const canUploadSentrySourceMaps = Boolean(
  sentryDsn
    && process.env.SENTRY_ORG
    && process.env.SENTRY_PROJECT
    && process.env.SENTRY_AUTH_TOKEN
)
const optimizeDepsInclude = [
  '@internationalized/date',
  'dompurify',
  'keycloak-js',
  'marked',
  'vue-i18n'
]

if (isSentryEnabled) {
  optimizeDepsInclude.push('@sentry/nuxt')
}

export default defineNuxtConfig({
  modules: [
    ...(isSentryEnabled ? ['@sentry/nuxt/module'] : []),
    '@nuxt/eslint',
    '@nuxt/ui',
    '@pinia/nuxt'
  ],

  sentry: {
    enabled: isSentryEnabled,
    dsn: sentryDsn,
    sourceMapsUploadOptions: {
      enabled: canUploadSentrySourceMaps,
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN
    }
  },

  hooks: {
    // A build must never publish the commercial TT Commons fonts tried
    // locally under public/fonts (UI-8): fail it instead. Not in `nuxt dev`,
    // which publishes nothing.
    ready(nuxt) {
      if (nuxt.options.dev) return
      assertNoCommercialFonts([resolve(nuxt.options.rootDir, nuxt.options.dir.public || 'public')])
    }
  },

  devtools: {
    enabled: process.env.NUXT_DEVTOOLS === 'true',

    timeline: {
      enabled: false
    }
  },

  ui: {
    fonts: false
  },

  // Light unless the person picks dark with the header toggle. The device's
  // own dark setting is not followed: the brand palette and the illustrations
  // were drawn for the light scheme, and dark is an opt-in.
  colorMode: {
    preference: 'light',
    fallback: 'light'
  },

  icon: {
    collections: ['lucide', 'simple-icons'],
    serverBundle: {
      collections: ['lucide', 'simple-icons']
    },
    // The static build has no server to answer icon requests, so any icon
    // not in the client bundle was fetched from api.iconify.design — one
    // more third party seeing every visitor. Bundle every icon the source
    // names (the scan reads .ts too: menus and tables name icons there).
    clientBundle: {
      scan: {
        globInclude: ['app/**/*.{vue,ts,js}']
      },
      sizeLimitKb: 512
    }
  },

  app: {
    baseURL: process.env['NUXT_APP_BASE_URL'] || '/',
    head: {
      title: 'Loading - WiseFood',
      titleTemplate: '%s - WiseFood'
    }
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      sentryDsn,
      sentryEnabled: isSentryEnabled,
      // Session Replay: off unless asked for, and then only with consent.
      sentryReplay: process.env.SENTRY_REPLAY_ENABLED === 'true',
      keycloakUrl: process.env.VITE_KEYCLOAK_URL,
      keycloakRealm: process.env.VITE_KEYCLOAK_REALM,
      keycloakClientId: process.env.VITE_KEYCLOAK_CLIENT_ID,
      wisefoodApiUrl: process.env.VITE_WISEFOOD_API_URL, // Data Catalog API: https://wisefood.gr/dc/api
      wisefoodRestApiUrl: process.env.VITE_WISEFOOD_REST_API_URL, // REST API: https://wisefood.gr/rest/api/v1
      recipeWranglerApiUrl: process.env.VITE_RECIPE_WRANGLER_API_URL,
      recipeWranglerMode: process.env.VITE_RECIPE_WRANGLER_MODE,
      flowsOrgId: process.env.VITE_FLOWS_ORG_ID, // Flows.js organization id (interactive walkthroughs)
      flowsEnvironment: process.env.VITE_FLOWS_ENVIRONMENT || 'production',
      flowsApiUrl: process.env.VITE_FLOWS_API_URL || '', // Override Flows apiUrl; empty => same-origin (proxied to api.flows-cloud.com)
      helpMediaBaseUrl: process.env.HELP_MEDIA_BASE_URL || '', // Help panel videos; empty => <baseURL>/help/media from public/
      // Build identifier for real user monitoring. Set it to the image tag or
      // the commit sha at build time; an error group's release is how anyone
      // tells a fixed crash from a live one.
      release: process.env.NUXT_PUBLIC_RELEASE || process.env.VITE_APP_RELEASE || ''
    }
  },
  routeRules: {
    '/': { ssr: false },
    '/profiles': { ssr: false },
    '/dashboard': { ssr: false },
    '/console': { ssr: false },
    '/console/**': { ssr: false },
    '/foodscholar/**': { ssr: false },
    '/recipe-wrangler/**': { ssr: false },
    '/foodchat/**': { ssr: false },
    // Proxy Flows' data API through our own origin so privacy browsers don't
    // block it as a third-party tracker. The SDK requests fixed /v2/sdk/* paths
    // against apiUrl (= our origin). nginx handles this in production; this rule
    // covers `nuxt dev` and the Nitro server build.
    '/v2/sdk/**': { proxy: { to: 'https://api.flows-cloud.com/v2/sdk/**' } }
  },

  compatibilityDate: '2025-01-15',

  // Tell Vue about Flows custom elements so it doesn't try to resolve them as components
  vue: {
    compilerOptions: {
      isCustomElement: (tag: string) => ['flows-floating-blocks', 'flows-slot'].includes(tag)
    }
  },

  vite: {
    resolve: {
      // No @vueuse/core shim any more: it only re-added `toValue`, which an
      // older reka-ui imported from @vueuse/core. Nothing installed imports it
      // from there now, and the shim's hard-coded store path broke on upgrade.
      dedupe: ['vue', '@vueuse/core', '@vueuse/shared']
    },
    define: {
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true
    },
    optimizeDeps: {
      include: optimizeDepsInclude
    }
  },
  debug: false,

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})


