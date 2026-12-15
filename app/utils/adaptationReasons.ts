/**
 * RecipeWrangler's swap sentences in the reader's language.
 *
 * The backend writes each swap's `reason` in English, from a fixed set of
 * rule sentences (services/adaptation/nutrition_swap_rules.py) and a few
 * patterns (nutrition_adaptation.py). The exact sentences map to keys under
 * `recipeWrangler.detail.adaptation.reasons`; the patterns are rebuilt from
 * their parts. Food names inside a pattern come from the food composition
 * tables and stay as they are (they are English in every language, like the
 * other catalogue data), tidied of the table's state words. A sentence this
 * file does not know is shown as the backend wrote it.
 */

type Translate = (key: string, params?: Record<string, unknown>) => string
type Has = (key: string) => boolean

const BASE = 'recipeWrangler.detail.adaptation.reasons.'

/** Exact backend sentences (lower case, as written) and their keys. */
export const REASON_KEYS: Record<string, string> = {
  'add half as much again of this vegetable/pulse to bulk out the dish': 'moreVeg',
  'use a leaner/lighter cut or version of the same food': 'leanerCut',
  'use a quarter less chocolate': 'lessChocolate',
  'use a quarter less sugar/honey; sweetness and texture stay recognisable': 'lessSugar',
  'use a reduced-fat version of the same cheese': 'reducedFatCheese',
  'use a reduced-salt stock (same form)': 'reducedSaltStockForm',
  'use a third less jam/sweet spread': 'lessJam',
  'use a third less nut butter': 'lessNutButter',
  'use a third less of the salty seasoning (stock cube/soy/fish sauce)': 'lessSaltySeasoning',
  'use a third less of the sauce/dressing': 'lessSauce',
  'use about a quarter less butter/margarine': 'lessButter',
  'use about a quarter less oil; measure it instead of pouring': 'lessOil',
  'use brown rice in place of white rice': 'brownRice',
  'use chicken or turkey sausages in place of pork or beef sausages (changes the dish)': 'poultrySausages',
  'use cooked beans (from dried, or a no-salt tin) instead of salted tinned ones': 'cookedBeans',
  'use cooked chickpeas (from dried, or a no-salt tin) instead of salted tinned ones': 'cookedChickpeas',
  'use cooked lentils (from dried, or a no-salt tin) instead of salted tinned ones': 'cookedLentils',
  'use cottage cheese or ricotta in place of feta (changes the dish: milder and wetter, add salt at the end)': 'cottageForFeta',
  'use filo pastry in place of puff or shortcrust (changes the dish: lighter and crisper)': 'filoPastry',
  'use half-fat crème fraîche': 'halfFatCremeFraiche',
  'use lean back bacon': 'leanBacon',
  'use lean beef mince': 'leanBeefMince',
  'use lean mince of the same meat': 'leanMince',
  'use lean or turkey ham in place of pepperoni (changes the topping)': 'hamForPepperoni',
  'use lean poultry breast in place of the fattier meat (changes the dish; shorten the cooking time)': 'poultryBreast',
  'use light coconut milk': 'lightCoconutMilk',
  'use light cream cheese': 'lightCreamCheese',
  'use light mozzarella': 'lightMozzarella',
  'use light sour cream': 'lightSourCream',
  'use low-fat plain yogurt': 'lowFatYogurt',
  'use low-sodium salt, and about a quarter less of it': 'lowSodiumSalt',
  'use plain low-fat yogurt in place of sour cream (stir in off the heat)': 'yogurtForSourCream',
  'use plain yogurt in place of flavoured yogurt': 'plainYogurt',
  'use reduced sugar and salt baked beans': 'reducedBakedBeans',
  'use reduced-fat cheddar': 'reducedFatCheddar',
  'use reduced-fat mayonnaise': 'reducedFatMayonnaise',
  'use reduced-fat sausages': 'reducedFatSausages',
  'use reduced-salt soy sauce': 'reducedSaltSoy',
  'use reduced-salt stock': 'reducedSaltStock',
  'use reduced-sugar jam': 'reducedSugarJam',
  'use reduced-sugar ketchup': 'reducedSugarKetchup',
  'use semi-skimmed milk in place of whole milk': 'semiSkimmedMilk',
  'use skinless chicken breast in place of skin-on thighs or legs (changes the cut; cook until just done)': 'skinlessChicken',
  'use the no-added-salt tinned version': 'noAddedSaltTin',
  'use tuna in water or brine instead of tuna in oil': 'tunaInWater',
  'use wholemeal bread in place of white bread': 'wholemealBread',
  'use wholemeal flour in place of white flour': 'wholemealFlour',
  'use wholemeal pasta in place of white pasta': 'wholemealPasta',
  'use wholemeal wraps/tortillas': 'wholemealWraps',
  'use wholewheat couscous': 'wholewheatCouscous'
}

/** "use a {group} version of the same food" */
const GROUP_KEYS: Record<string, string> = {
  'lower-fat': 'groupLowerFat',
  'lower-salt': 'groupLowerSalt',
  'lower-sugar': 'groupLowerSugar',
  'wholegrain': 'groupWholegrain'
}

/** "add {grams} g {what} per serving (the recipe lacks {gap})" */
const ADDITION_KEYS: Record<string, string> = {
  'low-fat plain yogurt (a pot)': 'addYogurt',
  'rolled oats': 'addOats',
  'fresh berries': 'addBerries',
  'a side portion of mixed vegetables': 'addVegetables',
  'cooked lentils': 'addLentils'
}

const STATE_WORDS = new Set(['raw', 'average', 'pasteurised', 'pasteurized', 'fresh', 'standard', 'uncooked', 'unprepared'])

/** "Bacon rashers, streaky, raw" → "Bacon rashers, streaky": the table's state words add nothing for a cook. */
export const tidyFoodName = (name: string): string => {
  const parts = name.split(',').map(part => part.trim()).filter(Boolean)
  const kept = parts.filter((part, index) => index === 0 || !STATE_WORDS.has(part.toLowerCase()))
  const text = kept.join(', ')
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}

/**
 * The reason in the reader's language, or null when this file does not know
 * it (the caller then shows the backend's sentence).
 */
export const localiseReason = (reason: string, t: Translate, te: Has): string | null => {
  const text = reason.trim().replace(/\s+/g, ' ')
  const lower = text.toLowerCase()
  const say = (key: string, params?: Record<string, unknown>) => (te(BASE + key) ? t(BASE + key, params) : null)

  const exact = REASON_KEYS[lower] ?? REASON_KEYS[lower.replace(/\s*\([a-z_]+\)$/, '')]
  if (exact) return say(exact)

  let match = lower.match(/^use a ([a-z-]+) version of the same food$/)
  if (match && GROUP_KEYS[match[1]!]) return say(GROUP_KEYS[match[1]!]!)

  match = text.match(/^swap (.+) for (.+) at the same amount$/i)
  if (match) return say('swapSameAmount', { from: tidyFoodName(match[1]!), to: tidyFoodName(match[2]!) })

  match = text.match(/^add (\d+(?:\.\d+)?) g (.+?) per serving(?: \(.*\))?$/i)
  if (match && ADDITION_KEYS[match[2]!.toLowerCase()]) return say(ADDITION_KEYS[match[2]!.toLowerCase()]!, { grams: match[1] })

  match = text.match(/^use about (\d+(?:\.\d+)?) g instead of (\d+(?:\.\d+)?) g$/i)
  if (match) return say('lessAmount', { after: match[1], before: match[2] })

  return null
}
