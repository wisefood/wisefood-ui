// Profile dietary groups → recipes_v2 diet tags (the index only carries the
// tags on the right side; unmapped groups like halal/kosher have no tag yet).
export const DIETARY_GROUP_TO_DIET_TAG: Record<string, string> = {
  vegan: 'vegan',
  raw_vegan: 'vegan',
  vegetarian: 'vegetarian',
  lacto_vegetarian: 'vegetarian',
  ovo_vegetarian: 'vegetarian',
  lacto_ovo_vegetarian: 'vegetarian',
  buddhist_vegetarian: 'vegetarian',
  plant_based: 'vegetarian',
  pescatarian: 'pescatarian',
  gluten_free: 'gluten_free',
  nut_free: 'nut_free',
  peanut_free: 'nut_free',
  dairy_free: 'dairy_free'
}

/** The diet tags a profile's dietary groups ask for, without repeats. */
export function dietTagsForGroups(groups: unknown): string[] {
  return [...new Set(
    (Array.isArray(groups) ? groups : [])
      .map(group => DIETARY_GROUP_TO_DIET_TAG[String(group || '').trim()])
      .filter((tag): tag is string => Boolean(tag))
  )]
}
