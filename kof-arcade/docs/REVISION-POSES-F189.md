# Revisión de poses — Fase 189

## Hallazgo
El solver de cinemática directa consumía directamente los valores numéricos de la pose. Un `NaN`, `Infinity` o desplazamiento desmesurado podía propagarse a las coordenadas de todas las articulaciones.

## Corrección
Se añadió `safePose` en `src/game/rig.ts`, aplicado al entrar en `solve`. Los ángulos no finitos usan valores neutros por articulación y los valores extremos se limitan a ±2π. `dip` se limita a ±100 y los valores no finitos se sustituyen por cero.

## Alcance y límites
La protección no cambia la definición normal de poses ni las constantes de longitud del esqueleto. Tampoco modifica daño, hitboxes, controles o escalas de personajes. Es una protección de integridad numérica, no una aprobación artística de cada pose. La revisión visual en ejecución sigue pendiente.
