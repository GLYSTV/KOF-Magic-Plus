# Parche 3D v4 - KOF-Magic-Plus

Actualización encima de v3 que añade iluminación dramática de tormenta con marca luminosa de impacto en el suelo y un wrapper listo para conectar en `FightScreen.tsx`.

## Archivos incluidos
- `kof-arcade/src/game/lighting3d.ts`: Rig de luces (`HemisphereLight`, `DirectionalLight` principal, `rimBlue`, `flashLight` dinámico) y anillo/decal luminoso en el suelo para el impacto.
- `kof-arcade/src/components/Fight3DLayer.tsx`: Wrapper que une `Quality3DToggle` + `Fight3DOverlay` en una sola etiqueta.

## Integración en `FightScreen.tsx`
1. Importa:
   ```tsx
   import { Fight3DLayer } from './Fight3DLayer';
   ```
2. Dentro del contenedor principal del combate (`position: relative`), agrega:
   ```tsx
   <Fight3DLayer
     p1={{ id: 'aldric', x: p1X, y: p1Y, facing: p1Facing }}
     p2={{ id: 'brom', x: p2X, y: p2Y, facing: p2Facing }}
     ultimateElapsedSec={ultimateTimer}
     triggerImpact={impactTriggered}
   />
   ```
