import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundle = await build({
  stdin: {
    contents: `import React from "react"; import {renderToStaticMarkup} from "react-dom/server";
    import {TouchControls} from "./src/components/TouchControls";
    console.log(renderToStaticMarkup(React.createElement(TouchControls,{onAction:()=>{},bromShortcut:true},React.createElement('canvas',{id:'arena-prueba'}))));`,
    resolveDir: root, loader: "tsx", sourcefile: "f54-layout-test.tsx",
  },
  jsx: "automatic", platform: "node", format: "cjs", bundle: true, write: false,
  loader: {".css":"empty"}, define:{"process.env.NODE_ENV":'"production"'},
});
let markup = "";
const originalLog = console.log;
try {
  console.log = (s) => { markup = s; };
  // Execute only our locally bundled React SSR fixture.
  const { createRequire } = await import("node:module");
  const fixtureRequire = createRequire(path.join(root,"package.json"));
  new Function("require","module","exports",bundle.outputFiles[0].text)(fixtureRequire,{exports:{}},{});
} finally { console.log = originalLog; }
const pad = markup.slice(markup.indexOf('class="tc-pad-group'),markup.indexOf('class="tc-special-rail'));
const special = markup.slice(markup.indexOf('class="tc-special-rail'));
const actions = html => [...html.matchAll(/data-action="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(actions(pad),["a","b","c","d"]);
assert.deepEqual(actions(special),["trans","sup","b+c","taunt"]);
assert.equal(actions(markup).length,8);
assert.equal((markup.match(/id="arena-prueba"/g)||[]).length,1);
assert.ok(markup.indexOf('class="tc-arena"') < markup.indexOf('class="tc-special-rail"'));
const css = fs.readFileSync(path.join(root,"src/components/controls.css"),"utf8");
assert.match(css,/\.tc-special-rail\{grid-column:1\/-1;grid-row:3/);
assert.match(css,/\.tc-special-rail\{grid-column:2;grid-row:2/);
assert.match(css,/\.tc-arena\{grid-column:2;grid-row:1;overflow:hidden\}/);
assert.match(css,/\.tc-with-arena \.tc-rail\{overflow:hidden\}/);
assert.match(css,/\.tc-inactive \.tc-rail,\.tc-inactive \.tc-special-rail\{display:none;pointer-events:none\}/);
assert.match(special,/aria-label="F: Cólera Carmesí · Atrás \+ F: Juicio del Emperador · Abajo \+ F: Eclipse Carmesí"/);
assert(special.includes("Atrás / ↓ + F"));
originalLog("OK: 12 comprobaciones de estructura, leyenda de Brom y reglas CSS (sin navegador).");
