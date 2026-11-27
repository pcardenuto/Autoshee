/**
 * Empacota o projeto PRANCHA em um único arquivo HTML autocontido (`Prancha-Portable.html`)
 * que pode ser aberto diretamente com duplo clique no macOS/Windows sem servidor HTTP.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const MODULE_ORDER = [
  'js/formats.js',
  'js/layout-engine.js',
  'js/renderer-canvas.js',
  'js/exporter-pdf.js',
  'js/sample-campaign.js',
  'js/app.js',
];

async function build() {
  const htmlRaw = await fs.readFile(path.join(rootDir, 'index.html'), 'utf-8');
  const cssRaw = await fs.readFile(path.join(rootDir, 'css/styles.css'), 'utf-8');

  const jsParts = [];
  for (const rel of MODULE_ORDER) {
    let code = await fs.readFile(path.join(rootDir, rel), 'utf-8');
    // Strip ES module import statements and `export ` keywords so everything shares one clean IIFE scope
    code = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
    code = code.replace(/^\s*export\s+(async\s+function|function|const|let|class)\b/gm, '$1');
    jsParts.push(`/* --- ${rel} --- */\n${code}`);
  }

  const bundledJs = `(function () {\n'use strict';\n${jsParts.join('\n\n')}\n})();`;

  let outHtml = htmlRaw.replace(
    /<link\s+rel="stylesheet"\s+href="\.\/css\/styles\.css"\s*\/?>/,
    `<style>\n${cssRaw}\n</style>`
  );
  outHtml = outHtml.replace(
    /<script\s+type="module"\s+src="\.\/js\/app\.js"><\/script>/,
    `<script>\n${bundledJs}\n</script>`
  );

  const targetPath = path.join(rootDir, 'Prancha-Portable.html');
  await fs.writeFile(targetPath, outHtml, 'utf-8');
  console.log(`Gerado com sucesso: ${targetPath} (${(outHtml.length / 1024).toFixed(1)} KB)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
