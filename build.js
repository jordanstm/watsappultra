import { build } from 'esbuild';

build({
  entryPoints: ['src/index.js'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  outfile: 'dist/index.js',
  format: 'esm',
  minify: true,
  external: ['puppeteer','qrcode'] // <- isso evita bundlar o Puppeteer
}).then(() => {
  console.log('✅ Build gerado com sucesso!');
}).catch((err) => {
  console.error('❌ Erro no build:', err);
});
