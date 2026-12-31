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
pnpm test
```

`pnpm build` checks every SVG and generates the packages. `pnpm test` then renders
every icon. Do not edit `packages/react/src/`, `packages/icons/svg/` or any
`dist/`: they are generated.

## Adding a framework

Every package is made from the same cleaned drawings, in two steps:

1. Add a folder in `packages/` with its `package.json`, at the same version as the
   others.
2. Add a script in `scripts/packages/` that turns the drawings into components,
   and call it from `scripts/build-icons.ts`. `react.ts` is the example to follow.

## Names

An icon's name is part of every package, so renaming one breaks the code of anyone
using it. Renames only ship in major versions.
