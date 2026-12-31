import { defineConfig } from 'tsup'

export default defineConfig({
  // Every icon is its own entry point, so each lands in its own chunk and a
  // consumer importing one icon never pulls in the rest. A single bundled
  // entry cannot achieve this: `Icon.displayName = '…'` is a module-scope
  // property mutation, which bundlers must treat as a side effect and preserve.
  entry: ['src/index.ts', 'src/types.ts', 'src/metadata.ts', 'src/*.tsx'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  splitting: true,
  treeshake: true,
  external: ['react'],
  outExtension: ({ format }) => ({ js: format === 'cjs' ? '.cjs' : '.js' }),
})
