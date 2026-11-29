import { build } from 'esbuild';

await build({
  entryPoints: ['src/app.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome110',
  outfile: 'renderer/bundle.js',
  sourcemap: false,
  logLevel: 'info'
});
