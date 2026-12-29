# Parche 3D v3 - KOF-Magic-Plus

Actualización encima de v2 con soporte para modelos `.glb`/`.gltf` reales y selector de calidad 2D / 3D Ligero / 3D Alto (ideal para Android/Capacitor).

## Archivos incluidos
- `kof-arcade/src/game/modelLoader3d.ts`: Cargador `GLTFLoader` con auto-escala, sombras y control de animaciones (`AnimationMixer`).
- `kof-arcade/src/game/quality3d.ts`: Perfiles de rendimiento (`off`, `low`, `high`) guardados en `localStorage`.
- `kof-arcade/src/components/Quality3DToggle.tsx`: Botón compacto para alternar entre `2D`, `3D Ligero` y `3D Alto` dentro de `FightScreen.tsx`.

## Dónde colocar los modelos 3D cuando los tengas
Crea la carpeta `kof-arcade/public/models/` y coloca tus archivos:
- `kof-arcade/public/models/aldric.glb`
- `kof-arcade/public/models/brom.glb`
