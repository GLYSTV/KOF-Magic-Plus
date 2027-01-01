import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];
const warnings = [];
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

for (const file of ['package.json', 'package-lock.json', 'src/game/moves.json']) {
  try { readJson(file); console.log(`OK JSON: ${file}`); }
  catch (error) { errors.push(`${file}: ${error.message}`); }
}

try {
  const pkg = readJson('package.json');
  const lock = readJson('package-lock.json');
  const lockedRoot = lock.packages?.[''];
  if (!lockedRoot) errors.push('package-lock.json no contiene packages[""]');
  else {
    for (const group of ['dependencies', 'devDependencies']) {
      const expected = pkg[group] ?? {};
      const actual = lockedRoot[group] ?? {};
      const missing = Object.keys(expected).filter(name => !(name in actual));
      const extra = Object.keys(actual).filter(name => !(name in expected));
      const changed = Object.keys(expected).filter(name => name in actual && expected[name] !== actual[name]);
      if (missing.length || extra.length || changed.length) {
        warnings.push(`${group} no coincide con package-lock. Faltan: ${missing.join(', ') || 'ninguno'}. Versiones distintas: ${changed.join(', ') || 'ninguna'}. Extras: ${extra.join(', ') || 'ninguno'}.`);
      }
    }
  }
} catch {}

const required = [
  'src/game/characters.ts', 'src/game/engine.ts', 'src/game/fx.ts',
  'src/game/pose.ts', 'src/game/rig.ts', 'src/game/ai.ts',
  'src/game/strikeArt.ts', 'src/game/transformationArt.ts', 'src/game/awakeningAudio.ts',
  'src/game/bracket.ts', 'src/components/BracketSummary.tsx',
  'scripts/test-f153-regression.mjs', 'scripts/test-f155-roster-assets.mjs', 'scripts/test-f156-package-integrity.mjs', 'scripts/test-f157-release-manifest.mjs', 'scripts/test-f158-runner-preflight.mjs',
  'scripts/test-f159-local-assets.mjs', 'scripts/test-f160-audio-intro.mjs', 'scripts/test-f161-impact-audio.mjs', 'scripts/test-f162-dragon-20-hits.mjs', 'scripts/test-f163-roster-combos.mjs', 'scripts/test-f190-pose-shortest-arc.mjs', 'scripts/test-f194-dodge-turn-pose.mjs', 'scripts/test-f195-strike-followthrough.mjs'
];
for (const file of required) {
  if (fs.existsSync(path.join(root, file))) console.log(`OK módulo: ${file}`);
  else errors.push(`Falta módulo esperado: ${file}`);
}

// Cobertura histórica que no está incluida en los archivos base/parches disponibles.
const historicalTests = [
  'scripts/test-f185-release-pipeline.mjs',
  'scripts/test-f186-roster-completeness.mjs',
  'scripts/test-f187-animation-frame-guard.mjs',
  'scripts/test-f188-atlas-crop-bounds.mjs',
  'scripts/test-f189-pose-finite-guard.mjs',
  'scripts/test-f191-hit-recoil.mjs',
  'scripts/test-f192-landing-recovery.mjs',
  'scripts/test-f193-directional-gait.mjs',
 ];
for (const file of historicalTests) {
  if (!fs.existsSync(path.join(root, file))) warnings.push(`Prueba histórica no disponible: ${file}`);
}

for (const dir of ['public/sprites/reina-hielo']) {
  const full = path.join(root, dir);
  if (fs.existsSync(full)) {
    const count = fs.readdirSync(full).filter(f => f.toLowerCase().endsWith('.png')).length;
    console.log(`INFO sprites PNG en ${dir}: ${count}`);
  } else warnings.push(`No existe carpeta ${dir}`);
}

for (const warning of warnings) console.warn(`AVISO: ${warning}`);
for (const error of errors) console.error(`ERROR: ${error}`);
if (errors.length) process.exit(1);
console.log('Validación estática terminada. Esto no sustituye TypeScript ni la compilación Vite.');
