import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const ROOT = resolve(here, '../..')
export const ICONS_DIR = join(ROOT, 'icons')
export const PACKAGES_DIR = join(ROOT, 'packages')

type WeightKey = string
type VariantKey = string

type IconsConfig = {
  grid: number
  viewBox: string
  style: 'stroke' | 'fill'
  weights: Record<WeightKey, { dir: string; label: string; prefix: string }>
  defaultWeight: WeightKey
  variants: Record<VariantKey, { dir: string; label: string; prefix: string }>
  defaultVariant: VariantKey
  /** Display name per category folder. */
  categories: Record<string, string>
}

export const config: IconsConfig = JSON.parse(
  readFileSync(join(ROOT, 'icons.config.json'), 'utf8'),
)

/**
 * The file-name prefix Figma exports for a weight and variant: sr- regular,
 * sm- medium, srs- regular solid, sms- medium solid.
 */
export function filePrefix(weight: WeightKey, variant: VariantKey): string {
  return `${config.weights[weight].prefix}${config.variants[variant].prefix}-`
}

/** Weights that actually have a directory on disk, in config order. */
export function availableWeights(): WeightKey[] {
  return Object.keys(config.weights).filter((w) =>
    existsSync(join(ICONS_DIR, config.weights[w].dir)),
  )
}

/** The display name of a category folder. Lint fails on a folder without one. */
export function categoryLabel(category: string): string {
  return config.categories[category] ?? category
}

export type IconSource = {
  /** Icon identity, shared across weights and variants. e.g. "heart" */
  name: string
  /** Folder the icon lives in. e.g. "arrows" */
  category: string
  /**
   * Absolute path per variant, then per weight. Not every variant or weight
   * is guaranteed present: most icons have no solid drawing, and a few
   * (star-half) have only a solid one.
   */
  variants: Record<VariantKey, Record<WeightKey, string>>
  /**
   * The variant a component renders without a `variant` prop: the configured
   * default when drawn, otherwise the first one that is.
   */
  primary: VariantKey
  /** Shorthand for variants[primary]: what weight-level reports count. */
  paths: Record<WeightKey, string>
  /** Every variant's category folder, to catch a pair filed apart. */
  categories: Record<VariantKey, string>
}

/** Every SVG file of an icon, across variants and weights. */
export function allPaths(icon: IconSource): { variant: VariantKey; weight: WeightKey; path: string }[] {
  return Object.entries(icon.variants).flatMap(([variant, byWeight]) =>
    Object.entries(byWeight).map(([weight, path]) => ({ variant, weight, path })),
  )
}

/**
 * Walks icons/<weight>/<variant>/<category>/*.svg and groups by icon identity,
 * so heart in two weights and two variants becomes one entry with four paths.
 */
export function discoverIcons(): IconSource[] {
  const byName = new Map<string, Omit<IconSource, 'primary' | 'paths' | 'category'>>()

  for (const weight of availableWeights()) {
    for (const variant of Object.keys(config.variants)) {
      const variantDir = join(ICONS_DIR, config.weights[weight].dir, config.variants[variant].dir)
      if (!existsSync(variantDir)) continue

      for (const category of readdirSync(variantDir, { withFileTypes: true })) {
        if (!category.isDirectory()) continue

        const categoryDir = join(variantDir, category.name)
        for (const file of readdirSync(categoryDir)) {
          if (!file.endsWith('.svg')) continue

          // Files keep Figma's prefix (sr- regular, sm- medium, srs- and sms-
          // for solid) so a re-export drops straight in. The weight and variant
          // are folders, so the prefix is dropped from the identity:
          // sr-heart.svg and srs-heart.svg are both "heart". Lint checks the
          // prefix matches the folder.
          const name = file.replace(/\.svg$/, '').replace(/^s[rm]s?-/, '')
          const entry = byName.get(name) ?? { name, variants: {}, categories: {} }
          entry.variants[variant] ??= {}
          entry.variants[variant][weight] = join(categoryDir, file)
          entry.categories[variant] ??= category.name
          byName.set(name, entry)
        }
      }
    }
  }

  const order = Object.keys(config.variants)
  return [...byName.values()]
    .map((entry) => {
      const primary = entry.variants[config.defaultVariant]
        ? config.defaultVariant
        : order.find((v) => entry.variants[v])!
      return {
        ...entry,
        primary,
        paths: entry.variants[primary],
        category: entry.categories[primary],
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function isKebabCase(name: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)
}

/** arrow-circle-down -> ArrowCircleDown */
export function toPascalCase(name: string): string {
  return name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

/**
 * Figma exports paint everything a literal color. Rewriting to currentColor at
 * build time keeps the source files as Figma produced them, so a re-export
 * doesn't create a spurious diff.
 */
export function toCurrentColor(svg: string): string {
  return svg.replace(
    /(fill|stroke)=(["'])(?!none\2)(#[0-9a-fA-F]{3,8}|black|white|rgba?\([^)]*\))\2/g,
    '$1="currentColor"',
  )
}

/** Strips the outer <svg> wrapper — the React component supplies its own. */
export function innerMarkup(svg: string): string {
  return svg
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .trim()
}

/**
 * Every component renders on the configured viewBox. If a source file was
 * exported on a different canvas, centre its artwork rather than stretching it
 * — scaling would change the stroke weight relative to every other icon.
 */
export function normalizeToGrid(svg: string, inner: string): string {
  const viewBox = svg.match(/viewBox=["']([^"']+)["']/)?.[1]?.trim()
  if (!viewBox || viewBox === config.viewBox) return inner

  const [, , w, h] = viewBox.split(/\s+/).map(Number)
  const [, , targetW, targetH] = config.viewBox.split(/\s+/).map(Number)
  if (![w, h, targetW, targetH].every(Number.isFinite)) return inner

  const dx = (targetW - w) / 2
  const dy = (targetH - h) / 2
  if (dx === 0 && dy === 0) return inner

  return `<g transform="translate(${round(dx)} ${round(dy)})">${inner}</g>`
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

const SHAPES = new Set(['svg', 'g', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'])
const ATTRIBUTES = new Set(
  (
    'xmlns viewBox width height x y x1 y1 x2 y2 cx cy r rx ry d points transform ' +
    'fill fill-rule fill-opacity clip-rule opacity ' +
    'stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity'
  ).split(' '),
)

/**
 * What an SVG holds besides plain shapes, or null. The files go into other
 * people's pages and the markup into the React components, so a script, a link
 * or an event handler in one would run there. Lists what is allowed rather than
 * what is not, so anything unexpected fails.
 */
export function unsafeMarkup(svg: string): string | null {
  const rest = svg.replace(/<\/?([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*\/?>/g, (tag, name, attributes) => {
    if (!SHAPES.has(name)) return tag
    for (const [, key, value] of attributes.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) {
      const plain = key === 'xmlns' ? value === 'http://www.w3.org/2000/svg' : /^[\w\s.,#()%+-]*$/.test(value)
      if (!ATTRIBUTES.has(key) || !plain || /url\(/i.test(value)) return `${key}="${value}"`
    }
    return ''
  })
  return rest.trim().slice(0, 80) || null
}
