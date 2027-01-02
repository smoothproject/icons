/**
 * Validates every SVG under icons/<weight>/<variant>/<category>/ against icons.config.json.
 *
 * Runs before every build. Each check corresponds to a real way Figma exports
 * drift apart from each other over time.
 *
 * Note: hardcoded fills are NOT an error — the build rewrites them to
 * currentColor. Keeping source files byte-identical to Figma's output means a
 * re-export produces no spurious diff.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import {
  ICONS_DIR,
  allPaths,
  availableWeights,
  config,
  discoverIcons,
  filePrefix,
  isKebabCase,
  unsafeMarkup,
} from './lib/shared.ts'

type Problem = { file: string; message: string }

const problems: Problem[] = []
const warnings: string[] = []

const weights = availableWeights()
if (weights.length === 0) {
  console.error(`No weight directories found in icons/. Expected one of: ${Object.values(config.weights).map((w) => w.dir).join(', ')}`)
  process.exit(1)
}

const sources = discoverIcons()
if (sources.length === 0) {
  console.error('No SVGs found. Add icons under icons/<weight>/<variant>/<category>/.')
  process.exit(1)
}

// discoverIcons() only reads icons/<weight>/<variant>/, so anything else in a
// weight folder is never built. An export dropped in the pre-variant place
// (icons/regular/arrows/) would vanish from the package with lint passing.
const variantDirs = new Set(Object.values(config.variants).map((v) => v.dir))
for (const weight of weights) {
  const weightDir = join(ICONS_DIR, config.weights[weight].dir)
  for (const entry of readdirSync(weightDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    if (entry.isDirectory() && variantDirs.has(entry.name)) continue
    problems.push({
      file: relative(ICONS_DIR, join(weightDir, entry.name)),
      message: `Not a variant folder, so it is never built. Move it under ${[...variantDirs]
        .map((d) => `${config.weights[weight].dir}/${d}/`)
        .join(' or ')}.`,
    })
  }
}

// The package publishes these names, so a new folder cannot ship without one.
for (const category of new Set(sources.flatMap((s) => Object.values(s.categories)))) {
  if (!config.categories[category]) {
    problems.push({
      file: category,
      message: 'Category has no display name. Add it to "categories" in icons.config.json.',
    })
  }
}

for (const icon of sources) {
  if (!isKebabCase(icon.name)) {
    problems.push({
      file: icon.name,
      message: `Name must be kebab-case. Use e.g. "arrow-circle-down".`,
    })
  }

  // A leading digit makes an invalid JavaScript identifier, so the generated
  // component fails to compile and takes the whole package build with it —
  // "2connected-circle" produced `const 2connectedCircle = …`. Caught here
  // rather than 400 files later in a cryptic esbuild error.
  if (/^[0-9]/.test(icon.name)) {
    problems.push({
      file: icon.name,
      message:
        'Name cannot start with a digit — the component name would be an invalid ' +
        'JavaScript identifier. Spell the number out, e.g. "two-connected-circle".',
    })
  }

  // The gallery files each drawing under its own folder's category, so a
  // solid heart filed apart from the outlined one would split the pair.
  const filed = new Set(Object.values(icon.categories))
  if (filed.size > 1) {
    problems.push({
      file: icon.name,
      message: `Variants are filed in different categories (${Object.entries(icon.categories)
        .map(([v, c]) => `${v}: ${c}`)
        .join(', ')}). Move them into one.`,
    })
  }

  // The prefix must match the folder, so a file's name alone says which
  // drawing it is: srs-heart.svg is regular solid wherever it ends up.
  for (const { variant, weight, path } of allPaths(icon)) {
    const expected = filePrefix(weight, variant)
    const file = path.split('/').pop()!
    if (!file.startsWith(expected) || file.slice(expected.length) !== `${icon.name}.svg`) {
      problems.push({
        file: relative(ICONS_DIR, path),
        message: `Prefix must be "${expected}" in ${config.weights[weight].dir}/${config.variants[variant].dir}/. Rename it ${expected}${icon.name}.svg.`,
      })
    }
  }

  for (const { path } of allPaths(icon)) {
    const svg = readFileSync(path, 'utf8')
    const label = relative(ICONS_DIR, path)

    const viewBox = svg.match(/viewBox=["']([^"']+)["']/)?.[1]
    if (!viewBox) {
      problems.push({ file: label, message: 'Missing viewBox attribute.' })
    } else if (viewBox.trim() !== config.viewBox) {
      // Off-grid artwork is centred on the correct canvas at build time so one
      // stray export cannot block the build — but it should still be redrawn,
      // since centring cannot recover the intended optical alignment.
      warnings.push(
        `${label}: viewBox is "${viewBox}", expected "${config.viewBox}". ` +
          `The build will centre it on a ${config.grid}×${config.grid} canvas — redraw it in Figma to fix properly.`,
      )
    }

    const unsafe = unsafeMarkup(svg)
    if (unsafe) {
      problems.push({
        file: label,
        message: `Only plain shapes are allowed. Remove: ${unsafe}`,
      })
    }

    // These leak global CSS into the consumer's page and collide between icons.
    if (/<style[\s>]/.test(svg)) {
      problems.push({ file: label, message: 'Contains a <style> block.' })
    }
    if (/\sclass=/.test(svg)) {
      problems.push({ file: label, message: 'Contains a class attribute.' })
    }
    if (/\sid=["']/.test(svg)) {
      problems.push({
        file: label,
        message: 'Contains an id attribute — disable "Include id attribute" on export.',
      })
    }
    if (!/<svg[\s>]/.test(svg)) {
      problems.push({ file: label, message: 'Does not appear to be an SVG.' })
    }
  }
}

// ---- duplicate artwork -----------------------------------------------------
// Two names for one drawing. It survives every other check — both files are
// valid SVGs on the right grid — so nothing catches it until someone notices
// the gallery showing the same glyph twice under different labels, or a
// supposed outlined/solid pair rendering identically.
//
// A warning rather than an error: which name to keep is a judgement call, and
// the fix is usually to redraw one in Figma rather than to delete either.
// Compared on path data alone, so it still fires when the wrappers differ.

const byGeometry = new Map<string, string[]>()
for (const icon of sources) {
  for (const { weight, path } of allPaths(icon)) {
    const svg = readFileSync(path, 'utf8')
    const geometry = svg.match(/\sd=["'][^"']*["']/g)?.join('') ?? ''
    if (!geometry) continue
    // Keyed by weight: comparing across weights would flag every unfinished
    // pair. Not by variant, so an outlined and solid drawing that came out
    // identical is still caught.
    const key = `${weight} ${geometry}`
    byGeometry.set(key, [...(byGeometry.get(key) ?? []), relative(ICONS_DIR, path)])
  }
}

for (const group of byGeometry.values()) {
  if (group.length > 1) {
    warnings.push(
      `identical artwork in ${group.length} files — ${group.join(', ')}. ` +
        `Redraw whichever is wrong in Figma, or drop the redundant name.`,
    )
  }
}

// ---- weight parity ---------------------------------------------------------
// An icon drawn in one weight only is almost always a forgotten export, and
// asking for the missing weight would quietly draw the other one. Checked against
// icons.config.json, not the folders found, or a whole missing weight would pass.

for (const icon of sources) {
  for (const [variant, byWeight] of Object.entries(icon.variants)) {
    for (const weight of Object.keys(config.weights).filter((w) => !byWeight[w])) {
      problems.push({
        file: icon.name,
        message: `No ${variant} drawing in ${config.weights[weight].label}. Add ${filePrefix(weight, variant)}${icon.name}.svg to ${config.weights[weight].dir}/${config.variants[variant].dir}/${icon.categories[variant]}/.`,
      })
    }
  }
}

// ---- report ----------------------------------------------------------------

if (problems.length > 0) {
  const byFile = new Map<string, string[]>()
  for (const { file, message } of problems) {
    byFile.set(file, [...(byFile.get(file) ?? []), message])
  }

  console.error(`\n✗ ${problems.length} problem(s) in ${byFile.size} file(s):\n`)
  for (const [file, messages] of byFile) {
    console.error(`  ${file}`)
    for (const m of messages) console.error(`    · ${m}`)
  }
  console.error('')
  process.exit(1)
}

for (const w of warnings) console.warn(`⚠ ${w}`)

const counts = Object.keys(config.variants)
  .flatMap((v) => weights.map((w) => `${sources.filter((i) => i.variants[v]?.[w]).length} ${v} ${w}`))
  .join(', ')

console.log(`✓ ${sources.length} icon(s) passed lint (${counts}).`)
