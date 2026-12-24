/**
 * What this browser keeps about the person using it, and how it forgets.
 *
 * Several features remember things locally so a reload does not lose them:
 * the FoodScholar thread (questions, answers and the thread id), the recipe
 * filters (allergens included), search history, recently viewed recipes, the
 * compare list, shopping-list ticks, the dashboard's cached suggestions. On a
 * shared machine — a booth, a library, a family laptop — the next person to
 * sit down inherited all of it: a guest who pressed "Erase my data now" left
 * their FoodScholar question on screen for the next one, and their allergens
 * silently filtered the next person's searches.
 *
 * Two safeguards, both here so the list of keys lives in one place:
 * - `clearPersonalState()` on sign-out, on "Erase my data now", and before a
 *   new guest session starts;
 * - `adoptPersonalState(userId)` whenever we learn who is signed in: state
 *   left by somebody else (a tab closed without signing out) is cleared
 *   before anyone sees it.
 *
 * Device settings stay: language, accessibility, colour scheme, layout
 * choices, which help topics were seen.
 */
import { useConsentStore } from '~/stores/consent'
import { useFoodChatStore } from '~/stores/foodchat'
import { useFoodScholarQaStore } from '~/stores/foodscholarQa'
import { useHouseholdStore } from '~/stores/household'
import { useRecipeStore } from '~/stores/recipe'

/** Whose state the per-person keys below belong to (a user id). */
const OWNER_KEY = 'wisefood_state_owner'

const PERSONAL_LOCAL_KEYS = [
  'wisefood-foodscholar-qa-thread',
  'recipe-favorites',
  'recipe-favorites-migrated',
  'recipe-recently-viewed',
  'recipe-search-history',
  'recipe-allergens',
  'recipe-sources',
  'recipe-dish-types',
  'recipe-diet-tags',
  'recipe-view-mode',
  'recipe-sort-by',
  'recipe-compare-list',
  'recipe-personalized-search',
  'wisefood_selected_member_id',
  'wisefood_household_setup_skipped',
  // "I know the text goes to Google": the next person has not been told.
  'wisefood_translation_ack'
]

const PERSONAL_LOCAL_PREFIXES = [
  'foodchat:shopping:',
  'dashboard.recommendedRecipes.'
]

const PERSONAL_SESSION_KEYS = [
  'wisefood_guest_preferences_prompt',
  'wf-insights-session-trail'
]

const PERSONAL_SESSION_PREFIXES = [
  'wisefood_consent_'
]

function sweep(storage: Storage, keys: string[], prefixes: string[]) {
  const doomed = new Set(keys)
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (key && prefixes.some(prefix => key.startsWith(prefix))) doomed.add(key)
  }
  for (const key of doomed) storage.removeItem(key)
}

/**
 * Forget everything this browser holds about the current person: the stores
 * in memory (an "Erase my data now" does not reload the page) and the
 * per-person keys in local and session storage.
 */
export function clearPersonalState(): void {
  if (typeof window === 'undefined') return

  const resets: Array<() => void> = [
    () => useRecipeStore().reset(),
    () => useFoodScholarQaStore().clear(),
    () => useHouseholdStore().reset(),
    () => useFoodChatStore().reset(),
    () => useConsentStore().reset()
  ]
  for (const reset of resets) {
    try {
      reset()
    } catch (error) {
      console.warn('[PersonalState] A store could not be reset:', error)
    }
  }

  try {
    sweep(window.localStorage, PERSONAL_LOCAL_KEYS, PERSONAL_LOCAL_PREFIXES)
    sweep(window.sessionStorage, PERSONAL_SESSION_KEYS, PERSONAL_SESSION_PREFIXES)
    window.localStorage.removeItem(OWNER_KEY)
  } catch (error) {
    // Storage blocked (some privacy modes): then nothing was kept either.
    console.warn('[PersonalState] Storage could not be cleared:', error)
  }
}

/**
 * Record that the per-person state now belongs to `userId`, first clearing
 * whatever somebody else left behind.
 */
export function adoptPersonalState(userId: string | null | undefined): void {
  if (!userId || typeof window === 'undefined') return
  try {
    const owner = window.localStorage.getItem(OWNER_KEY)
    if (owner && owner !== userId) clearPersonalState()
    window.localStorage.setItem(OWNER_KEY, userId)
  } catch {
    // Blocked storage keeps nothing to leak.
  }
}
