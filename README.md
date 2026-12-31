# Smoothproject Icons

![A grid of icons from the set](.github/preview.png)

500 icons for React, drawn on a 24px grid in two weights, Regular and Medium. Free for personal and commercial use.

## Install

```bash
npm install @smoothproject/icons
```

## Use

```tsx
import { ArrowRight, Heart, Search } from '@smoothproject/icons'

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
| `variant` | `"outlined"` or `"solid"`, only on icons with a solid drawing | `"outlined"` |

Every other prop and the `ref` go to the `<svg>`, so `className`, `onClick` and `style` all work.
Importing one icon adds about 1 KB to your bundle, not the whole set.

## Accessibility

Hide an icon that only decorates text, and name one that stands alone:

```tsx
<button><Search aria-hidden="true" /> Search</button>
<Search role="img" aria-label="Search" />
```

## Plain SVG files

The same icons ship as files, for use without React:

```
@smoothproject/icons/svg/regular/heart.svg
@smoothproject/icons/svg/medium/heart.svg
@smoothproject/icons/svg/regular/heart-solid.svg
```

## Icon list

Names, categories, weights and variants, for building a picker or a search:

```tsx
import { categories, icons } from '@smoothproject/icons/metadata'

icons[0] // { name, componentName, category, variants }
```

## Contributing

Missing an icon, or found a problem? [Open an issue](https://github.com/smoothproject/icons/issues/new/choose). To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

```
icons/<weight>/<variant>/<category>/   the SVG files, the only source
icons.config.json                      grid, weights, variants and category names
packages/react/                        the npm package, generated from icons/
scripts/                               check, optimise and build
```

### File names

Files keep the names they have in Figma: a prefix for the weight and variant, then the icon name.

| Prefix | Weight | Variant | Example |
|---|---|---|---|
| `sr-` | Regular | Outlined | `sr-heart.svg` |
| `sm-` | Medium | Outlined | `sm-heart.svg` |
| `srs-` | Regular | Solid | `srs-heart.svg` |
| `sms-` | Medium | Solid | `sms-heart.svg` |

These four files are one icon, `<Heart />`. The npm package drops the prefix.

## License

[MIT](LICENSE)
