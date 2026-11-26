import { cp, mkdir } from 'node:fs/promises';

await mkdir('public/vendor', { recursive: true });
for (const file of ['pdf.mjs', 'pdf.worker.mjs']) {
  await cp(`node_modules/pdfjs-dist/build/${file}`, `public/vendor/${file}`);
}
for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(`node_modules/pdfjs-dist/${folder}`, `public/vendor/${folder}`, { recursive: true });
}
