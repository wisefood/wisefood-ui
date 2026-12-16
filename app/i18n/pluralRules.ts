/**
 * Slovenian counts take four forms: 1 vir, 2 vira, 3 viri, 5 virov (and 101
 * like 1, 102 like 2, …). A Slovenian message with four `|` choices is picked
 * by that rule; any other message keeps vue-i18n's default choice, so a
 * two-choice text such as a footer link is unchanged.
 */
function defaultChoice(choice: number, choicesLength: number): number {
  const n = Math.abs(choice)
  if (choicesLength === 2) return n ? (n > 1 ? 1 : 0) : 1
  return n ? Math.min(n, 2) : 0
}

export function slovenianChoice(choice: number, choicesLength: number): number {
  if (choicesLength !== 4) return defaultChoice(choice, choicesLength)
  const rest = Math.abs(choice) % 100
  if (rest === 1) return 0
  if (rest === 2) return 1
  if (rest === 3 || rest === 4) return 2
  return 3
}

export const pluralRules = { sl: slovenianChoice }
