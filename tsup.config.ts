import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'cli/index': 'src/cli/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  minify: false,
  outDir: 'dist',
  external: [
    'commander',
    'node-ssh',
    'js-yaml',
    'ora',
    'inquirer',
    'chalk',
    'p-limit',
    'rxjs',
  ],
});
