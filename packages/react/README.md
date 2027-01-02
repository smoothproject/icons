# Smoothproject Icons for React

500 icons for React, drawn on a 24px grid in two weights, Regular and Medium. Free for personal and commercial use.

**[Browse all icons at icons.smoothproject.net](https://icons.smoothproject.net)**

## Install

```bash
npm install @smoothproject/icons-react
```

## Use

```tsx
import { ArrowRight, Heart, Search } from '@smoothproject/icons-react'

<ArrowRight />
<ArrowRight size={32} color="tomato" />
<Search weight="medium" />
<Heart variant="solid" />
```

| Prop | Values | Default |
|---|---|---|
| `size` | number or string | `24` |
| `color` | any CSS color | `currentColor` |
| `weight` | `"regular"` or `"medium"` | `"regular"` |
| `variant` | `"outlined"` or `"solid"`, only on icons with a solid drawing | `"outlined"`, except `StarHalf`, which is always solid |

Every other prop and the `ref` go to the `<svg>`, so `className`, `onClick` and `style` all work.
Importing one icon adds about 1 KB to your bundle, not the whole set.

## Accessibility

Hide an icon that only decorates text, and name one that stands alone:

```tsx
<button><Search aria-hidden="true" /> Search</button>
<Search role="img" aria-label="Search" />
```

## Other formats

Not using React? [`@smoothproject/icons`](https://www.npmjs.com/package/@smoothproject/icons) has the same icons as SVG files, with a list of their names and categories.

## License

MIT
