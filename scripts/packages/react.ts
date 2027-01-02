/**
 * @smoothproject/icons-react: one component per icon, holding all its weights
 * and variants. Writes packages/react/src/, which tsup then bundles.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Icon } from '../lib/drawings.ts'
import { PACKAGES_DIR, config } from '../lib/shared.ts'

const SRC = join(PACKAGES_DIR, 'react/src')

export function buildReactPackage(icons: Icon[]) {
  // Wipe generated output so deleted icons don't linger as stale components.
  rmSync(SRC, { recursive: true, force: true })
  mkdirSync(SRC, { recursive: true })

  for (const { componentName, drawings, primary } of icons) {
    const bodies = Object.fromEntries(
      Object.entries(drawings).map(([variant, byWeight]) => [
        variant,
        Object.fromEntries(Object.entries(byWeight).map(([w, markup]) => [w, toReact(markup)])),
      ]),
    )
    writeFileSync(join(SRC, `${componentName}.tsx`), componentSource(componentName, bodies, primary), 'utf8')
  }

  // Pure re-export barrel + "sideEffects": false is what makes the package
  // tree-shakable — importing one icon must not pull in the rest.
  writeFileSync(
    join(SRC, 'index.ts'),
    [
      `export type { IconProps, IconVariant, IconWeight, VariantProps } from './types'`,
      ...icons.map((i) => `export { default as ${i.componentName} } from './${i.componentName}'`),
      '',
    ].join('\n'),
    'utf8',
  )

  writeFileSync(join(SRC, 'types.ts'), typesSource(), 'utf8')
}

/**
 * Each shape carries its own colour, which wins over the root's, so the
 * `color` prop has to reach the shapes too.
 */
function toReact(markup: string): string {
  return toJsx(markup).replace(/\b(fill|stroke)="currentColor"/g, '$1={color}')
}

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

  return `import * as React from 'react'
import type { IconProps${multi ? ', VariantProps' : ''} } from './types'

const ${componentName} = /* @__PURE__ */ React.forwardRef<SVGSVGElement, ${propsType}>(
  ({ size = ${config.grid}, color = 'currentColor', weight = ${JSON.stringify(config.defaultWeight)}${variantArg}, children, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="${config.viewBox}"
      width={size}
      height={size}
      fill={color}
      {...props}
    >
      {children}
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

  return `import type { ReactNode, SVGProps } from 'react'

export type IconWeight = ${union}

export type IconVariant = ${variants}

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'fill' | 'dangerouslySetInnerHTML'> {
  /** Width and height in pixels. Defaults to ${config.grid}. */
  size?: number | string
  /** Fill color. Defaults to "currentColor" so it inherits from CSS. */
  color?: string
  /**
   * Stroke weight of the icon. Falls back to "${config.defaultWeight}" if the
   * icon has not been drawn in the requested weight.
   */
  weight?: IconWeight
  /** Drawn before the icon: a <title> or <desc> for screen readers, for example. */
  children?: ReactNode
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
