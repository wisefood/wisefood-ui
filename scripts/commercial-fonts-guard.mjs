/**
 * Refuse to build a site that would ship the commercial TT Commons fonts.
 *
 * They were tried locally under public/fonts (see .gitignore). Everything in
 * public/ is copied into the site, and the image that ran in production in
 * December 2026 served them, because it was built from a working tree that
 * had them. `.dockerignore` keeps them out of a clean Docker build; this
 * guard stops every other build path too (a local `nuxt generate`, a build
 * from a dirty tree), and the Dockerfile checks the output once more.
 *
 *   node scripts/commercial-fonts-guard.mjs [dir ...]   (default: public)
 */
import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/** TT Commons in any spelling a file or folder might use. */
const COMMERCIAL = /tt[-_ ]?commons/i

export function findCommercialFonts(dir) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  return entries.flatMap((entry) => {
    const path = join(dir, entry.name)
    if (COMMERCIAL.test(entry.name)) return [path]
    return entry.isDirectory() ? findCommercialFonts(path) : []
  })
}

/** Throws with the offending paths when any directory holds TT Commons. */
export function assertNoCommercialFonts(dirs) {
  const found = dirs.flatMap(dir => findCommercialFonts(dir))
  if (found.length === 0) return
  const list = found.map(path => `  ${relative(process.cwd(), path) || path}`).join('\n')
  throw new Error(
    `Commercial TT Commons font files would be published with the site:\n${list}\n`
    + 'Remove them (the site uses Quicksand) before building.'
  )
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    assertNoCommercialFonts(process.argv.length > 2 ? process.argv.slice(2) : ['public'])
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
