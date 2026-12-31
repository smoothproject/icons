/**
 * @smoothproject/icons: the plain SVG files and the list of what the set holds.
 * No framework, and no dependencies.
 *
 *   svg/<weight>/heart.svg, svg/<weight>/heart-solid.svg   without the Figma prefix
 *   dist/index.js, index.cjs, index.d.ts                   names, categories, weights, variants
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Icon } from '../lib/drawings.ts'
import { PACKAGES_DIR, allPaths, availableWeights, categoryLabel, config } from '../lib/shared.ts'

const DIR = join(PACKAGES_DIR, 'icons')

export function buildIconsPackage(icons: Icon[]) {
  // Wipe generated output so deleted icons don't linger.
  for (const dir of ['svg', 'dist']) rmSync(join(DIR, dir), { recursive: true, force: true })
  mkdirSync(join(DIR, 'dist'), { recursive: true })

  // A solid file would silently overwrite an outlined icon already called that.
  const names = new Set(icons.map((i) => i.name))
  const clashes = icons.flatMap((i) =>
    Object.keys(i.variants)
      .filter((v) => v !== config.defaultVariant && names.has(`${i.name}-${v}`))
      .map((v) => `${i.name}-${v}`),
  )
  if (clashes.length > 0) {
    throw new Error(`Names collide with a solid drawing: ${clashes.join(', ')}. Rename the outlined icon.`)
  }

  for (const icon of icons) {
    for (const { variant, weight, path } of allPaths(icon)) {
      const suffix = variant === config.defaultVariant ? '' : `-${variant}`
      const target = join(DIR, 'svg', weight, `${icon.name}${suffix}.svg`)
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(path, target)
    }
  }

  const list = icons.map((i) => ({
    name: i.name,
    componentName: i.componentName,
    category: i.category,
    variants: Object.fromEntries(
      Object.keys(config.variants)
        .filter((v) => i.variants[v])
        .map((v) => [v, Object.keys(i.variants[v])]),
    ),
  }))
  const categories = [...new Set(icons.map((i) => i.category))]
    .sort()
    .map((name) => ({ name, label: categoryLabel(name) }))
  const weights = availableWeights().map((name) => ({ name, label: config.weights[name].label }))

  const values: Record<string, string> = {
    weights: JSON.stringify(weights),
    defaultWeight: JSON.stringify(config.defaultWeight),
    defaultVariant: JSON.stringify(config.defaultVariant),
    categories: JSON.stringify(categories, null, 2),
    icons: `[\n${list.map((i) => `  ${JSON.stringify(i)},`).join('\n')}\n]`,
  }
  const write = (file: string, prefix: string) =>
    writeFileSync(
      join(DIR, 'dist', file),
      Object.entries(values)
        .map(([name, value]) => `${prefix}${name} = ${value}\n`)
        .join('\n'),
      'utf8',
    )
  write('index.js', 'export const ')
  write('index.cjs', 'exports.')

  const union = (keys: string[]) => keys.map((k) => JSON.stringify(k)).join(' | ')
  const types = `export type IconWeight = ${union(Object.keys(config.weights))}

export type IconVariant = ${union(Object.keys(config.variants))}

export interface IconMetadata {
  /** "arrow-up" */
  name: string
  /** The component to import from a framework package: "ArrowUp" */
  componentName: string
  /** Matches the \`name\` of an entry in \`categories\`. */
  category: string
  /** The weights drawn, for each variant the icon has. */
  variants: Partial<Record<IconVariant, IconWeight[]>>
}

export declare const weights: { name: IconWeight; label: string }[]
export declare const defaultWeight: IconWeight
export declare const defaultVariant: IconVariant
export declare const categories: { name: string; label: string }[]
export declare const icons: IconMetadata[]
`
  // One per module format, or TypeScript reports the types as ESM-only.
  writeFileSync(join(DIR, 'dist/index.d.ts'), types, 'utf8')
  writeFileSync(join(DIR, 'dist/index.d.cts'), types, 'utf8')
}
