/**
 * The step every package shares: reads each SVG once, cleans it, and hands over
 * plain markup. A framework package only turns this into its own components,
 * so all of them draw exactly the same shapes.
 */
import { readFileSync } from 'node:fs'
import { optimize, type Config } from 'svgo'
import {
  allPaths,
  discoverIcons,
  innerMarkup,
  normalizeToGrid,
  toCurrentColor,
  toPascalCase,
  type IconSource,
} from './shared.ts'

export type Icon = IconSource & {
  /** "arrow-up" -> "ArrowUp", the same in every framework. */
  componentName: string
  /**
   * What goes inside the <svg>, per variant and then per weight. Plain SVG
   * attributes, painted with currentColor.
   */
  drawings: Record<string, Record<string, string>>
}

const svgoConfig: Config = {
  multipass: true,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          // Without a viewBox the icon cannot scale.
          removeViewBox: false,
          // Merging distorts shapes that rely on fill-rule="evenodd".
          mergePaths: false,
        },
      },
    },
    'removeDimensions',
    // clip-path goes with id: Figma wraps paths in a clip to the 24×24 frame,
    // which clips nothing. Stripping the id but not the reference left
    // clip-path="url(#a)" pointing at a deleted <clipPath>, which some
    // browsers render as nothing at all.
    { name: 'removeAttrs', params: { attrs: '(id|data-name|class|clip-path)' } },
  ],
}

export function readIcons(): Icon[] {
  return discoverIcons().map((source) => {
    const drawings: Icon['drawings'] = {}
    for (const { variant, weight, path } of allPaths(source)) {
      const { data } = optimize(readFileSync(path, 'utf8'), svgoConfig)

      // currentColor must be applied after SVGO — it collapses colour values and
      // would otherwise re-literalise them.
      const colored = toCurrentColor(data)
      // Components fill their root <svg>, which outline icons need. A
      // stroke-drawn icon loses the source's root fill="none" when the inner
      // markup is lifted out, so its strokes would be filled in as solid
      // shapes. Re-declare it on a wrapper for those icons only.
      const inner = innerMarkup(colored)
      const markup = /\sstroke="(?!none")/.test(inner) ? `<g fill="none">${inner}</g>` : inner
      drawings[variant] ??= {}
      drawings[variant][weight] = normalizeToGrid(colored, markup)
    }
    return { ...source, componentName: toPascalCase(source.name), drawings }
  })
}
