# Parche 3D v6 - KOF-Magic-Plus

Actualización encima de v5 que unifica `Fight3DLayer.tsx` con `Fight3DOverlayV5.tsx` e incluye el hook `useUltimate3D` para controlar los 10 segundos de la cinemática desde `FightScreen.tsx`.

## Archivos incluidos
- `kof-arcade/src/components/Fight3DLayer.tsx`: Actualizado para renderizar `Fight3DOverlayV5` (reemplaza la versión de v4).
- `kof-arcade/src/game/useUltimate3D.ts`: Hook React para iniciar, avanzar y detener el temporizador de la definitiva y disparar `triggerImpact` exactamente a los `7.0s`.

## Ejemplo de uso en `FightScreen.tsx`
```tsx
import { Fight3DLayer } from './Fight3DLayer';
import { useUltimate3D } from '../game/useUltimate3D';

// Dentro del componente:
const ult3D = useUltimate3D();

// Al activar el ataque definitivo de Rey Aldric:
// ult3D.startUltimate();

// En el JSX del combate:
<Fight3DLayer
  p1={{ id: 'aldric', x: p1X, y: p1Y, facing: p1Facing }}
  p2={{ id: 'brom', x: p2X, y: p2Y, facing: p2Facing }}
  ultimateElapsedSec={ult3D.ultimateElapsedSec}
  triggerImpact={ult3D.triggerImpact}
/>
```
