// Renders every drawing from the built package: each must exist, and take the
// size and color it is given.
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { icons } from '@smoothproject/icons'
import * as components from './dist/index.js'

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
      // Weights may match (carets have no line to thicken); variants may not.
      assert(!byWeight.has(weight) || byWeight.get(weight) !== svg, `${icon.name}: outlined and solid draw the same thing`)
      byWeight.set(weight, svg)
      drawings += 1
    }
  }
}
assert.equal(Object.keys(components).length, icons.length)
console.log(`✓ ${icons.length} React components, ${drawings} drawings.`)
