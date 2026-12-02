import { defineConfig } from 'tsup';

// Workspace consumers: admin portal and website.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  outDir: 'dist',
});
