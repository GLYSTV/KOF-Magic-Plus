# Parche 3D v2 - KOF-Magic-Plus

Actualización encima de v1 con VFX volumétricos/escombros, escenario 3D base y componente listo para `FightScreen.tsx`.

## Archivos incluidos
- `kof-arcade/src/game/vfx3d.ts`: Vórtice eléctrico, escombros instanciados (`InstancedMesh`) y curva de dragón energético.
- `kof-arcade/src/game/stage3d.ts`: Pilares y arco de arena 3D con sombras.
- `kof-arcade/src/components/Fight3DOverlay.tsx`: Overlay 3D sincronizado con `p1`, `p2` y `ultimateElapsedSec` sin romper tu bucle 2D.

## Uso rápido en `FightScreen.tsx`
```tsx
<Fight3DOverlay
  enabled={true}
  p1={{ id: 'aldric', x: 360, y: 540, facing: 1 }}
  p2={{ id: 'brom', x: 880, y: 540, facing: -1 }}
  ultimateElapsedSec={ultimateTimer}
  triggerImpact={impactTriggered}
/>
```
