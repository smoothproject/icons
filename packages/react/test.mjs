// Renders every drawing from the built package: each must exist, take the size
// and color it is given, and draw the same shapes as its SVG file.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { icons } from '@smoothproject/icons'
import * as components from './dist/index.js'

const SVG_DIR = new URL('../icons/svg/', import.meta.url)

/** Every shape in an <svg> with its attributes in a fixed order, to compare two. */
function shapes(svg) {
  return [...svg.matchAll(/<(?!svg\b|g\b|\/)([a-z]+)([^>]*)>/gi)].map(
    ([, tag, attributes]) => `${tag} ${(attributes.match(/[\w-]+="[^"]*"/g) ?? []).sort().join(' ')}`,
  )
}

let drawings = 0
for (const icon of icons) {
  const Icon = components[icon.componentName]
  assert(Icon, `${icon.componentName} is not exported`)
  const byWeight = new Map()
  for (const [variant, weights] of Object.entries(icon.variants)) {
    for (const weight of weights) {
      // Outline-only icons do not take the variant prop.
      const props = { weight, ...(variant === 'outlined' ? {} : { variant }) }
      const svg = renderToStaticMarkup(createElement(Icon, { ...props, size: 32, color: 'tomato' }))
      assert.match(svg, /width="32" height="32" fill="tomato"/, `${icon.name}: size or color ignored`)
      assert.doesNotMatch(svg, /currentColor/, `${icon.name}: color does not reach the shapes`)
      const file = readFileSync(new URL(`${weight}/${variant}/${icon.name}.svg`, SVG_DIR), 'utf8')
      const drawn = shapes(renderToStaticMarkup(createElement(Icon, props)))
      assert(drawn.length > 0, `${icon.name}: draws nothing`)
      assert.deepEqual(drawn, shapes(file), `${icon.name}: ${weight} ${variant} does not match its SVG file`)
      // Weights may match (carets have no line to thicken); variants may not.
      assert(!byWeight.has(weight) || byWeight.get(weight) !== svg, `${icon.name}: outlined and solid draw the same thing`)
      byWeight.set(weight, svg)
      drawings += 1
    }
  }
}

// A title for screen readers sits beside the drawing instead of being dropped.
const titled = renderToStaticMarkup(createElement(components.Search, { role: 'img' }, createElement('title', null, 'Search')))
assert.match(titled, /<svg[^>]*><title>Search<\/title><(path|g|circle)/, 'children are dropped')

assert.equal(Object.keys(components).length, icons.length)
console.log(`✓ ${icons.length} React components, ${drawings} drawings.`)
