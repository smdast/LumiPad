import { build } from 'esbuild'
await build({
  entryPoints: ['src/app.jsx'],
  bundle: true,
  minify: true,
  legalComments: 'inline',
  outfile: 'www/app.js',
  target: 'chrome121',
  jsx: 'automatic',
})
