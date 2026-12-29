# Parche 3D v7 - KOF-Magic-Plus

Conecta por fin `Fight3DLayer` y `useUltimate3D` dentro de `FightScreen.tsx` para que la capa 3D y el selector `2D / 3D Ligero / 3D Alto` aparezcan en combate.

## Archivo incluido
- `kof-arcade/src/components/FightScreen.tsx`: Actualizado con `fighters3D`, disparo automático al entrar en transformación (`transTime > 0`) o `aldricSlam`, y montaje de `<Fight3DLayer />` sobre el canvas.
