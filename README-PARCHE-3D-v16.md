# Parche 3D + CI v16 - KOF-Magic-Plus

Consolida las mejores piezas listas para subir a GitHub:
- `kof-arcade/src/components/Fight3DOverlayV5.tsx`: resuelve `models/*.glb` con `import.meta.env.BASE_URL` (compatible con GitHub Pages y Capacitor), mantiene ocultas cápsulas/suelo/cilindros placeholder y conserva la transparencia WebGL.
- `kof-arcade/src/game/selector3d.css`: separa el selector de modo 3D del HUD.
- `kof-arcade/public/models/README.txt`: guía para subir `aldric.glb` y `brom.glb`.
- `.github/workflows/pages.yml`: corrige `name:` en minúsculas y habilita caché de `npm`.
- `.github/workflows/apk-debug.yml`: genera y sube `app-debug.apk` sin depender de `ANDROID_KEYSTORE`.
