/**
 * icons/<weight>/<variant>/<category>/*.svg
 *   -> packages/react/svg/<weight>/    (plain SVG files for the npm package)
 *   -> packages/react/src/*.tsx        (one component per icon, all weights and variants)
 *   -> packages/react/src/metadata.ts (names, categories, weights and variants)
 *
 * Pure: reads only from icons/, never the network. That is what keeps
 * every build reproducible, without Figma credentials.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { optimize } from 'svgo'
import {
  PACKAGE_SRC,
  PACKAGE_SVG,
  availableWeights,
  categoryLabel,
  config,
  allPaths,
  discoverIcons,
  innerMarkup,
  normalizeToGrid,
  toCurrentColor,
  toPascalCase,
} from './lib/shared.ts'

const weights = availableWeights()
const sources = discoverIcons()

// Wipe generated output so deleted icons don't linger as stale components.
rmSync(PACKAGE_SRC, { recursive: true, force: true })
mkdirSync(PACKAGE_SRC, { recursive: true })

// The npm package also ships the plain files, for anyone not using React:
// svg/<weight>/heart.svg and heart-solid.svg, without the Figma prefix.
// A solid file would silently overwrite an outlined icon already called that.
const plainNames = new Set(sources.map((s) => s.name))
const clashes = sources.flatMap((s) =>
  Object.keys(s.variants)
    .filter((v) => v !== config.defaultVariant && plainNames.has(`${s.name}-${v}`))
    .map((v) => `${s.name}-${v}`),
)
if (clashes.length > 0) {
  console.error(`\n✗ Names collide with a solid drawing: ${clashes.join(', ')}. Rename the outlined icon.\n`)
  process.exit(1)
}
rmSync(PACKAGE_SVG, { recursive: true, force: true })
for (const icon of sources) {
  for (const { variant, weight, path } of allPaths(icon)) {
    const suffix = variant === config.defaultVariant ? '' : `-${variant}`
    const target = join(PACKAGE_SVG, weight, `${icon.name}${suffix}.svg`)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(path, target)
  }
}

const svgoConfig = {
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

type Built = {
  name: string
  componentName: string
  /** Inner JSX markup per variant, then per weight. */
  bodies: Record<string, Record<string, string>>
}

const built: Built[] = []

for (const icon of sources) {
  const bodies: Record<string, Record<string, string>> = {}

  for (const { variant, weight, path } of allPaths(icon)) {
    const raw = readFileSync(path, 'utf8')
    const { data } = optimize(raw, svgoConfig)

    // currentColor must be applied after SVGO — it collapses colour values and
    // would otherwise re-literalise them.
    const colored = toCurrentColor(data)
    // The component sets fill={color} on its root <svg>, which outline icons
    // need. A stroke-drawn icon loses the source's root fill="none" when the
    // inner markup is lifted out, so its strokes would be filled in as solid
    // shapes. Re-declare it on a wrapper for those icons only.
    const inner = innerMarkup(colored)
    const markup = /\sstroke="(?!none")/.test(inner) ? `<g fill="none">${inner}</g>` : inner
    bodies[variant] ??= {}
    // Each shape carries its own colour, which wins over the root's, so the
    // `color` prop has to reach the shapes too.
    bodies[variant][weight] = toJsx(normalizeToGrid(colored, markup)).replace(
      /\b(fill|stroke)="currentColor"/g,
      '$1={color}',
    )
  }

  const componentName = toPascalCase(icon.name)
  built.push({ name: icon.name, componentName, bodies })

  writeFileSync(
    join(PACKAGE_SRC, `${componentName}.tsx`),
    componentSource(componentName, bodies, icon.primary),
    'utf8',
  )
}

// Pure re-export barrel + "sideEffects": false is what makes the package
// tree-shakable — importing one icon must not pull in the rest.
writeFileSync(
  join(PACKAGE_SRC, 'index.ts'),
  [
    `export type { IconProps, IconVariant, IconWeight, VariantProps } from './types'`,
    ...built.map((b) => `export { default as ${b.componentName} } from './${b.componentName}'`),
    '',
  ].join('\n'),
  'utf8',
)

writeFileSync(join(PACKAGE_SRC, 'types.ts'), typesSource(), 'utf8')

// ---- metadata --------------------------------------------------------------
// What the set holds, for anything that lists or searches the icons, such as
// the website: import it from '@smoothproject/icons/metadata'. Names only, not
// the SVG markup, which would make it several times larger.
const metadata = sources.map((s) => ({
  name: s.name,
  componentName: toPascalCase(s.name),
  category: s.category,
  variants: Object.fromEntries(
    Object.keys(config.variants)
      .filter((v) => s.variants[v])
      .map((v) => [v, Object.keys(s.variants[v])]),
  ),
}))

const categories = [...new Set(metadata.map((m) => m.category))]
  .sort()
  .map((name) => ({ name, label: categoryLabel(name) }))

writeFileSync(
  join(PACKAGE_SRC, 'metadata.ts'),
  `// GENERATED by scripts/build-icons.ts. Do not edit.
import type { IconVariant, IconWeight } from './types'

export interface IconMetadata {
  /** "arrow-up" */
  name: string
  /** The export to import: "ArrowUp" */
  componentName: string
  /** Matches the \`name\` of an entry in \`categories\`. */
  category: string
  /** The weights drawn, for each variant the icon has. */
  variants: Partial<Record<IconVariant, IconWeight[]>>
}

export const weights: { name: IconWeight; label: string }[] = ${JSON.stringify(
    weights.map((w) => ({ name: w, label: config.weights[w].label })),
  )}

export const defaultWeight: IconWeight = ${JSON.stringify(config.defaultWeight)}

export const defaultVariant: IconVariant = ${JSON.stringify(config.defaultVariant)}

export const categories: { name: string; label: string }[] = ${JSON.stringify(categories, null, 2)}

export const icons: IconMetadata[] = [
${metadata.map((m) => `  ${JSON.stringify(m)},`).join('\n')}
]
`,
  'utf8',
)

const counts = Object.keys(config.variants)
  .flatMap((v) => weights.map((w) => `${built.filter((b) => b.bodies[v]?.[w]).length} ${v} ${w}`))
  .join(', ')

console.log(`✓ Generated ${built.length} component(s) — ${counts}.`)

// ---- templates -------------------------------------------------------------

/**
 * SVG attribute names -> JSX equivalents (fill-rule -> fillRule, etc).
 *
 * Anchored on the `=` that follows the attribute name, and on the whitespace or
 * `<` that precedes it, so only real attributes are rewritten. The previous
 * version tested the 3-character match `a-b` for an `=` it could never contain,
 * which meant path data was never actually excluded: `d="M0 0a-b"` came out as
 * `d="M0 0aB"`. No icon in the set currently contains a `[a-z]-[a-z]` sequence
 * inside a `d` attribute — SVGO normalises arc flags away — so nothing was
 * corrupted, but a future export would have produced a broken path silently
 * rather than failing the build.
 */
function toJsx(markup: string): string {
  return markup.replace(
    /(?<=[\s<])([a-z]+(?:-[a-z]+)+)(?==)/g,
    (name) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
  )
}

function componentSource(
  componentName: string,
  bodies: Record<string, Record<string, string>>,
  primary: string,
): string {
  const variants = Object.keys(config.variants).filter((v) => bodies[v])

  // The markup is emitted inline inside the render body rather than hoisted to
  // a module-scope lookup object. A hoisted object is a module-level side
  // effect that bundlers cannot prove is unused, which defeats tree-shaking:
  // importing one icon would pull in every other icon's path data.
  //
  // Chained ternaries, innermost-first, so the fallback is the final else:
  // the primary variant across variants, the default weight across weights.
  const byWeight = (weighted: Record<string, string>, indent: string) => {
    const available = Object.keys(weighted)
    const fallback = available.includes(config.defaultWeight) ? config.defaultWeight : available[0]
    const others = available.filter((w) => w !== fallback)
    return others.reduceRight(
      (accum, w) => `weight === ${JSON.stringify(w)} ? (\n${indent}  <>${weighted[w]}</>\n${indent}) : ${accum}`,
      `(\n${indent}  <>${weighted[fallback]}</>\n${indent})`,
    )
  }

  const others = variants.filter((v) => v !== primary)
  const rendered = `      {${others.reduceRight(
    (accum, v) => `variant === ${JSON.stringify(v)} ? (\n        ${byWeight(bodies[v], '        ')}\n      ) : ${accum}`,
    byWeight(bodies[primary], '      '),
  )}}`

  // Only an icon drawn in more than one variant takes the prop, and only the
  // variants it has: <Copy variant="solid" /> is a type error rather than an
  // outline drawn where a solid one was asked for. A solid-only icon
  // (StarHalf) accepts variant="solid" too, since that is what it draws; the
  // prop is pulled out of ...props so it never reaches the <svg>.
  const multi = variants.length > 1 || primary !== config.defaultVariant
  const union = variants.map((v) => JSON.stringify(v)).join(' | ')
  const propsType = multi ? `IconProps & VariantProps<${union}>` : 'IconProps'
  const variantArg = !multi ? '' : others.length > 0 ? `, variant = ${JSON.stringify(primary)}` : ', variant: _variant'

  return `import { forwardRef } from 'react'
import type { IconProps${multi ? ', VariantProps' : ''} } from './types'

const ${componentName} = /* @__PURE__ */ forwardRef<SVGSVGElement, ${propsType}>(
  ({ size = ${config.grid}, color = 'currentColor', weight = ${JSON.stringify(config.defaultWeight)}${variantArg}, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="${config.viewBox}"
      width={size}
      height={size}
      fill={color}
      {...props}
    >
${rendered}
    </svg>
  ),
)

${componentName}.displayName = '${componentName}'

export default ${componentName}
`
}

function typesSource(): string {
  const union = Object.keys(config.weights)
    .map((w) => JSON.stringify(w))
    .join(' | ')

  const variants = Object.keys(config.variants)
    .map((v) => JSON.stringify(v))
    .join(' | ')

  return `import type { SVGProps } from 'react'

export type IconWeight = ${union}

export type IconVariant = ${variants}

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'fill'> {
  /** Width and height in pixels. Defaults to ${config.grid}. */
  size?: number | string
  /** Fill color. Defaults to "currentColor" so it inherits from CSS. */
  color?: string
  /**
   * Stroke weight of the icon. Falls back to "${config.defaultWeight}" if the
   * icon has not been drawn in the requested weight.
   */
  weight?: IconWeight
}

/**
 * Added only to icons drawn in more than one variant, or only in a
 * non-default one (StarHalf), narrowed to the variants each has, so asking
 * for a drawing that does not exist fails type-checking.
 */
export interface VariantProps<V extends IconVariant> {
  /** Outlined or solid drawing. Defaults to "${config.defaultVariant}" when the icon has one. */
  variant?: V
}
`
}
