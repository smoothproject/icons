/** The lint must let plain drawings through and stop anything that could run or load. */
import assert from 'node:assert/strict'
import { unsafeMarkup } from './lib/shared.ts'

const svg = (inner: string, root = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg"${root} viewBox="0 0 24 24">${inner}</svg>\n`

const safe = [
  svg('<path fill="currentColor" d="M1 1h2v-.5z"/>'),
  svg('<g fill="none"><circle cx="1" cy="1" r="1" stroke="#000"/></g>'),
  svg('<rect width="2" height="2" transform="rotate(45 1 1)"/>'),
]
const unsafe = [
  svg('<script>alert(1)</script>'),
  svg('', ' onload="alert(1)"'),
  svg('<path onclick="alert(1)" d="M0 0"/>'),
  svg("<path onclick='alert(1)' d='M0 0'/>"),
  svg('<path onclick=alert(1) d="M0 0"/>'),
  svg('<image href="https://example.com/x.png"/>'),
  svg('<a href="javascript:alert(1)"><path d="M0 0"/></a>'),
  svg('<use xlink:href="#a"/>'),
  svg('<foreignObject><p>x</p></foreignObject>'),
  svg('<animate attributeName="d" values="a"/>'),
  svg('<path style="fill:red" d="M0 0"/>'),
  svg('<path fill="url(https://example.com/x)" d="M0 0"/>'),
  svg('<path fill="&#117;rl(x)" d="M0 0"/>'),
  svg('{alert(1)}'),
  svg('<!-- note --><path d="M0 0"/>'),
  `<!DOCTYPE svg [<!ENTITY x "y">]>${svg('')}`,
]

for (const s of safe) assert.equal(unsafeMarkup(s), null, `should pass: ${s}`)
for (const s of unsafe) assert(unsafeMarkup(s), `should fail: ${s}`)
console.log(`✓ Lint stops ${unsafe.length} kinds of unsafe SVG.`)
