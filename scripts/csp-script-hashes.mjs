#!/usr/bin/env node
/**
 * The CSP hash of every inline script `nuxt generate` wrote.
 *
 * The generated pages carry a few inline scripts (the import map, the
 * colour-mode bootstrap, Nuxt's runtime config, the silent-SSO relay).
 * They are fixed at build time, so the Content-Security-Policy allows exactly
 * these by hash instead of allowing inline script in general. The Docker
 * build writes the list next to the site; the container's entrypoint puts it
 * into the policy (nginx/build-csp.sh).
 *
 *   node scripts/csp-script-hashes.mjs [.output/public] [out-file]
 *
 * Fails when it finds none: a build without inline scripts would mean the
 * generator changed, and the policy needs looking at rather than guessing.
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] || '.output/public'
const outFile = process.argv[3]

/** Script types a browser executes, and so a CSP governs. */
const EXECUTABLE = new Set(['', 'text/javascript', 'application/javascript', 'module', 'importmap'])

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(path)
    return entry.name.endsWith('.html') ? [path] : []
  })
}

const hashes = new Map()
for (const file of htmlFiles(root)) {
  const html = readFileSync(file, 'utf8')
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const [, attrs, body] = match
    if (/\ssrc\s*=/i.test(attrs)) continue
    const type = (attrs.match(/\stype\s*=\s*["']?([^"'\s>]+)/i)?.[1] ?? '').toLowerCase()
    if (!EXECUTABLE.has(type)) continue
    const source = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`
    if (!hashes.has(source)) hashes.set(source, file)
  }
}

if (hashes.size === 0) {
  console.error(`csp-script-hashes: no inline scripts found under ${root}`)
  process.exit(1)
}

const lines = [...hashes.keys()].join('\n') + '\n'
if (outFile) writeFileSync(outFile, lines)
else process.stdout.write(lines)
for (const [source, file] of hashes) console.error(`csp-script-hashes: ${source}  (first seen in ${file})`)
