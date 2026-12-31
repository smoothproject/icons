# Contributing

Thank you for helping. The most useful things you can do are:

- **Request an icon** that is missing.
- **Report a problem**, such as a misaligned shape, a wrong name or a package error.

Both have a form under Issues.

## Drawings

Please do not send new or redrawn icons as pull requests. Every icon is drawn in
the same Figma file so the set stays consistent. Open an issue instead, and we
will draw it.

## Code

Fixes to the build scripts, the package or the docs are welcome as pull requests.

```bash
pnpm install
pnpm build
```

`pnpm build` checks every SVG, generates the React components and bundles the
package. Do not edit `packages/react/src/` or `packages/react/svg/`: both are
generated.

## Names

An icon's name is part of the package, so renaming one breaks the code of anyone
using it. Renames only ship in major versions.
