// F159: detecta imports locales y URLs de assets que apuntan a archivos inexistentes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const sourceRoot = path.join(root, 'src');
const sourceExts = ['', '.ts', '.tsx', '.js', '.jsx', '.json', '.css', '.svg', '.png', '.webp', '.jpg', '.jpeg', '.mp3', '.ogg', '.wav'];
const problems = [];
let checked = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : /\.(?:ts|tsx|js|jsx|css)$/.test(entry.name) ? [full] : [];
  });
}
function existsAsModule(base) {
  return sourceExts.some((ext) => fs.existsSync(base + ext)) ||
    ['index.ts', 'index.tsx', 'index.js', 'index.jsx'].some((name) => fs.existsSync(path.join(base, name)));
}

for (const file of walk(sourceRoot)) {
  const content = fs.readFileSync(file, 'utf8');
  const patterns = [
    /(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      const specifier = match[1].split('?')[0].split('#')[0];
      if (!specifier.startsWith('.')) continue;
      const target = path.resolve(path.dirname(file), specifier);
      checked++;
      if (!existsAsModule(target)) {
        problems.push(`${path.relative(root, file)} -> ${specifier}`);
      }
    }
  }
}

assert.equal(problems.length, 0, `Referencias locales rotas (${problems.length}):\n${problems.join('\n')}`);
console.log(`OK F159: ${checked} referencias locales revisadas; no se encontraron imports ni assets relativos faltantes.`);
