import { isAdmin } from '~/utils/authRoles'
import systemApi from '~/services/systemApi'

/**
 * Routes that stay reachable while the platform is closed.
 *
 * `/login` because the admin has to be able to get in; `/maintenance` because
 * that is where everyone else is sent, and a guard that redirects its own
 * destination loops.
 */
const OPEN_PATHS = ['/login', '/maintenance']

/**
 * How long the first navigation waits for the answer before showing the page
 * anyway. Long enough for a healthy gateway; short enough that a hung one
 * costs a blink rather than a blank page.
 */
const FIRST_ANSWER_WAIT_MS = 1500

/** The one `/system/info` request of this page load, shared by every navigation. */
let pending: Promise<void> | null = null

const isOpenPath = (path: string) =>
  OPEN_PATHS.some(open => path === open || path.startsWith(`${open}/`))

/** Admins keep working while the platform is closed; everyone else is sent to the sign. */
async function mayEnterWhileClosed(): Promise<boolean> {
  const authStore = useAuthStore()
  try {
    const signedIn = await authStore.initialize()
    return Boolean(signedIn && isAdmin(authStore.roleList))
  } catch (error) {
    console.warn('[Maintenance] Could not establish who is signed in:', error)
    return false
  }
}

/**
 * The browser half of maintenance mode.
 *
 * The API refuses non-admins with a 503 the moment the switch is on, so this
 * guard is not what keeps anyone out — it is what turns "every request fails"
 * into a page that says why. It asks `/system/info` once per page load, which
 * is unauthenticated on purpose: a person who has not signed in yet is the one
 * most in need of being told at the door.
 *
 * The answer is cached in `useState` for the life of the app so navigating
 * between pages costs nothing; a full reload asks again, which is how the site
 * reopens for everyone once the admin flips the switch back.
 *
 * It never holds the page hostage. The first navigation waits at most
 * `FIRST_ANSWER_WAIT_MS`; if the answer is slower the page renders, and the
 * redirect happens when (and if) the answer says the platform is closed. The
 * request itself gives up after a few seconds, and any failure counts as open.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  // Static assets and Nuxt internals never reach a route middleware, so only
  // pages get here. A page that is itself part of the closed-sign machinery
  // is left alone.
  if (isOpenPath(to.path)) {
    return
  }

  const closed = useState<boolean | null>('platform-maintenance', () => null)
  const router = useRouter()

  if (closed.value === null) {
    if (!pending) {
      pending = systemApi.getInfo()
        .then((info) => {
          closed.value = Boolean(info?.maintenance)
        })
        .catch((error) => {
          // If we cannot tell, the platform is open: the API's own 503s will
          // say otherwise if it is not. A guard that fails closed turns any
          // blip on `/info` into a site-wide outage page, which is worse than
          // the blip.
          console.warn('[Maintenance] Could not read platform status:', error)
          closed.value = false
        })
    }

    const answered = await Promise.race([
      pending.then(() => true),
      new Promise<boolean>(resolve => setTimeout(() => resolve(false), FIRST_ANSWER_WAIT_MS))
    ])

    if (!answered) {
      // Show the page now and move only if the late answer says "closed".
      void pending.then(async () => {
        if (!closed.value || await mayEnterWhileClosed()) return
        if (!isOpenPath(router.currentRoute.value.path)) {
          await router.replace('/maintenance')
        }
      })
      return
    }
  }

  if (!closed.value) {
    return
  }

  if (await mayEnterWhileClosed()) {
    return
  }

  return navigateTo('/maintenance')
})
