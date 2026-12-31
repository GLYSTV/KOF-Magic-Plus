// Se ejecuta solo después de "npx cap sync android" (ver package.json).
// Copia el plugin Wi-Fi al proyecto Android y lo registra en MainActivity.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dir = path.join(root, "android/app/src/main/java/com/glystv/kofarcade");
const mainFile = path.join(dir, "MainActivity.java");

if (!fs.existsSync(mainFile)) {
  console.error("ERROR Wi-Fi: no se encontró " + mainFile);
  process.exit(1);
}

for (const file of ["LanSocket.java", "LanLinkPlugin.java"]) {
  fs.copyFileSync(path.join(root, "native/android", file), path.join(dir, file));
}

let java = fs.readFileSync(mainFile, "utf8");
if (!java.includes("LanLinkPlugin")) {
  const register = "registerPlugin(LanLinkPlugin.class);";
  if (/super\.onCreate\(savedInstanceState\);/.test(java)) {
    java = java.replace("super.onCreate(savedInstanceState);", `${register}\n    super.onCreate(savedInstanceState);`);
  } else {
    // MainActivity vacía, tal como la crea Capacitor.
    java = java.replace(
      /extends BridgeActivity\s*\{\s*\}/,
      `extends BridgeActivity {\n  @Override\n  public void onCreate(android.os.Bundle savedInstanceState) {\n    ${register}\n    super.onCreate(savedInstanceState);\n  }\n}`,
    );
  }
  if (!java.includes(register)) {
    console.error("ERROR Wi-Fi: no se pudo registrar el plugin en MainActivity");
    process.exit(1);
  }
  fs.writeFileSync(mainFile, java);
}
console.log("Plugin Wi-Fi (LanLink) instalado.");

// Sin este permiso Android ignora navigator.vibrate().
const manifestFile = path.join(root, "android/app/src/main/AndroidManifest.xml");
let manifest = fs.readFileSync(manifestFile, "utf8");
if (!manifest.includes("android.permission.VIBRATE")) {
  manifest = manifest.replace("</manifest>", '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
  fs.writeFileSync(manifestFile, manifest);
}
if (!manifest.includes("android.permission.INTERNET")) {
  manifest = manifest.replace("</manifest>", '    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>');
  fs.writeFileSync(manifestFile, manifest);
}
console.log("Permisos LAN y vibración listos.");

// Icono de la aplicación.
fs.cpSync(path.join(root, "native/android/res"), path.join(root, "android/app/src/main/res"), { recursive: true });
console.log("Icono instalado.");
