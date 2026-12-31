/**
 * icons/<weight>/<variant>/<category>/*.svg
 *   -> packages/icons   plain SVG files and the icon list
 *   -> packages/react   React components
 *
 * To add a framework: give it a folder in packages/ and a script in
 * scripts/packages/, then call it here. The icons and the other packages do not
 * change.
 *
 * Pure: reads only from the repo, never the network, so every build is
 * reproducible without Figma credentials.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { readIcons } from './lib/drawings.ts'
import { PACKAGES_DIR, availableWeights, config } from './lib/shared.ts'
import { buildIconsPackage } from './packages/icons.ts'
import { buildReactPackage } from './packages/react.ts'

// All packages share one version, so 1.2.0 holds the same icons in each.
const versions = readdirSync(PACKAGES_DIR)
  .map((dir) => join(PACKAGES_DIR, dir, 'package.json'))
  .filter((file) => existsSync(file))
  .map((file) => JSON.parse(readFileSync(file, 'utf8')) as { name: string; version: string })
if (new Set(versions.map((p) => p.version)).size > 1) {
  console.error(`\n✗ Packages must share one version: ${versions.map((p) => `${p.name} ${p.version}`).join(', ')}.\n`)
  process.exit(1)
}

const icons = readIcons()
buildIconsPackage(icons)
buildReactPackage(icons)

const counts = Object.keys(config.variants)
  .flatMap((v) => availableWeights().map((w) => `${icons.filter((i) => i.drawings[v]?.[w]).length} ${v} ${w}`))
  .join(', ')
console.log(`✓ Generated ${icons.length} icon(s) for ${versions.map((p) => p.name).join(' and ')} (${counts}).`)
