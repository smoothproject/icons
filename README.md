# Smoothproject Icons

![A grid of icons from the set](.github/preview.png)

500 icons, drawn on a 24px grid in two weights, Regular and Medium. Free for personal and commercial use.

**[Browse all icons at icons.smoothproject.net](https://icons.smoothproject.net)**

| Package | For |
|---|---|
| [`@smoothproject/icons-react`](packages/react) | React components |
| [`@smoothproject/icons`](packages/icons) | Plain SVG files and the icon list, for anything else |

## React

```bash
npm install @smoothproject/icons-react
```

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

## Any other project

```bash
npm install @smoothproject/icons
```

The SVG files are in `svg/<weight>/<variant>/`, for example `svg/regular/outlined/heart.svg` and `svg/regular/solid/heart.svg`.

## AI coding tools

Add the skill, and Claude Code, Cursor and other AI tools will take their icons from this set:

```bash
npx skills add smoothproject/icons
```

Or copy [`SKILL.md`](skills/smoothproject-icons/SKILL.md) into your tool's skills folder.

## Contributing

Missing an icon, or found a problem? [Open an issue](https://github.com/smoothproject/icons/issues/new/choose). To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

```
icons/<weight>/<variant>/<category>/   the SVG files, the only source
icons.config.json                      grid, weights, variants and category names
packages/icons/                        @smoothproject/icons
packages/react/                        @smoothproject/icons-react
scripts/                               check, optimise and build
skills/                                the skill for AI coding tools
```

### File names

Files keep the names they have in Figma: a prefix for the weight and variant, then the icon name.

| Prefix | Weight | Variant | Example |
|---|---|---|---|
| `sr-` | Regular | Outlined | `sr-heart.svg` |
| `sm-` | Medium | Outlined | `sm-heart.svg` |
| `srs-` | Regular | Solid | `srs-heart.svg` |
| `sms-` | Medium | Solid | `sms-heart.svg` |

These four files are one icon, `<Heart />`. The npm packages drop the prefix.

## License

[MIT](LICENSE)
