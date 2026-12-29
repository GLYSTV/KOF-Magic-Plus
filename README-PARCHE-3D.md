# Parche 3D v1 - KOF-Magic-Plus

Este paquete contiene los archivos nuevos para iniciar la capa 3D híbrida con **Three.js** sin sobrescribir tu motor 2D actual.

## Archivos incluidos
- `kof-arcade/src/game/render3d.ts`: Renderizador 3D base con iluminación PBR, sombras, cámara dinámica, *camera shake* y haz de impacto vertical.
- `kof-arcade/src/game/aldric/ultimate3d.ts`: Control de las 4 fases cinemáticas (`windup`, `ascent`, `lock`, `impact`) para el ataque definitivo de Rey Aldric.

## Pasos para montarlo en GitHub
1. Descomprime el ZIP y copia la carpeta `kof-arcade/src/game/...` dentro de la misma ruta de tu repositorio.
2. Instala las dependencias en `kof-arcade/`:
   ```bash
   npm install three @types/three
   ```
3. Sube los cambios a GitHub:
   ```bash
   git add .
   git commit -m "feat: add 3D renderer base and Aldric ultimate phases"
   git push
   ```
