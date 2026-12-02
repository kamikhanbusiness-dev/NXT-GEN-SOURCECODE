import { defineConfig } from 'tsup';

// Two entry points: the package root (client + shared helpers and schemas) and `./client` (the API client only,
// zod-free, for browser bundles). ESM output shares code between them through split chunks.
export default defineConfig({
  entry: { index: 'src/index.ts', client: 'src/client.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  outDir: 'dist',
});
