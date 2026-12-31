/**
 * Rewrites icons/**\/*.svg in place with SVGO.
 *
 * This is a deliberate, occasional command — NOT part of `pnpm build`. The
 * build already optimises on the way into the package, so this exists for two
 * other reasons:
 *
 *   1. the source files also ship in the package, for use without React
 *   2. Figma writes coordinates to 5 decimal places, so re-exporting an
 *      unchanged icon can produce a large diff of pure noise
 *
 * Run with --check to fail instead of writing (useful in CI).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { optimize } from 'svgo'
import { ICONS_DIR, allPaths, discoverIcons, toCurrentColor } from './lib/shared.ts'

const checkOnly = process.argv.includes('--check')

const config = {
  multipass: true,
  plugins: [
    {
      name: 'preset-default' as const,
      params: {
        overrides: {
          // Without a viewBox the icon cannot scale.
          removeViewBox: false,
          // Merging distorts shapes that rely on fill-rule="evenodd".
          mergePaths: false,
          // 3dp is well below what is visible on a 24px grid, and collapses
          // Figma's 5dp output.
          cleanupNumericValues: { floatPrecision: 3 },
          convertPathData: { floatPrecision: 3 },
        },
      },
    },
    'removeDimensions' as const,
    // clip-path goes with id: Figma wraps paths in a clip to the 24×24 frame,
    // which clips nothing. Stripping the id but not the reference left
    // clip-path="url(#a)" pointing at a deleted <clipPath>, which some
    // browsers render as nothing at all.
    { name: 'removeAttrs' as const, params: { attrs: '(id|data-name|class|clip-path)' } },
  ],
}

let before = 0
let after = 0
let changed = 0
const unchanged: string[] = []

for (const icon of discoverIcons()) {
  for (const { path } of allPaths(icon)) {
    const raw = readFileSync(path, 'utf8')
    const { data } = optimize(raw, config)

    // currentColor after SVGO — it collapses colour values and would otherwise
    // re-literalise them. The trailing newline is part of what gets written, so
    // it belongs here too: comparing without it reported every already-optimised
    // file as needing work, one byte at a time, and --check could never pass.
    const next = toCurrentColor(data) + '\n'

    before += raw.length
    after += next.length

    if (next !== raw) {
      changed += 1
      if (!checkOnly) writeFileSync(path, next, 'utf8')
    } else {
      unchanged.push(relative(ICONS_DIR, path))
    }
  }
}

const saved = before - after
const pct = before === 0 ? 0 : Math.round((saved / before) * 100)

if (checkOnly) {
  if (changed > 0) {
    console.error(
      `✗ ${changed} icon(s) are not optimised — run "pnpm optimise:icons" (${fmt(saved)} to save).`,
    )
    process.exit(1)
  }
  console.log(`✓ All ${unchanged.length} icon(s) already optimised.`)
} else {
  console.log(
    `✓ Optimised ${changed} icon(s): ${fmt(before)} → ${fmt(after)} (−${pct}%, ${fmt(saved)} saved).`,
  )
}

function fmt(bytes: number): string {
  return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`
}
