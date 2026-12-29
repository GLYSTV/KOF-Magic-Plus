# Parche 3D v14 Final - KOF-Magic-Plus

Cierra la integración 3D al 100% a nivel de código:
- Transparencia WebGL garantizada (`alpha: true`) sobre el combate 2D y HUD.
- Ocultación de cápsulas y suelo placeholder.
- Dragón eléctrico segmentado, anillo de energía en el suelo y destello de impacto (`impactFlash`).
- Cámara dinámica por fase con *screen-shake*.
- Carpeta `kof-arcade/public/models/` lista para recibir `aldric.glb` y `brom.glb`.

## Archivos incluidos
- `kof-arcade/src/components/Fight3DOverlayV5.tsx`
- `kof-arcade/public/models/README.txt`

## Cómo aplicarlo
1. Descomprime `KOF-Magic-Plus-3D-Patch-v14-Final.zip` y copia `kof-arcade/` encima de tu carpeta `kof-arcade/`.
2. Haz *commit* y *push* en GitHub.
3. Verifica en **Actions** que `build` y `apk` terminen en verde y prueba el modo **3D Alto**.
