# KOF Arcade — KOF Magic Plus

Juego de peleas 3 contra 3 hecho con React + Canvas + Vite. Luchadores originales.

**Estilo visual v2 (semi-realista):** luchadores con sombreado y músculos, escenarios con iluminación y niebla, chispas y destellos en los golpes, reflejos en el suelo, grano de película, viñeta y marcador oscuro.

## Modos
- **Torneo Arcade**: 3 equipos CPU y el jefe final **Abaddón** (170 de vida) en el Cráter del Volcán.
- **Supervivencia**: rivales sin fin, cada vez más duros; cada 5 victorias aparece Abaddón.
- **Duelo rápido** y **2 jugadores** (mismo teclado).
- **Entrenamiento**: vida y poder infinitos, rival inmóvil.

## Controles (J1 / J2)
| Acción | J1 | J2 |
|---|---|---|
| Mover / saltar / bloquear | A D / W / S | ← → / ↑ / ↓ |
| Golpes A B C D | J K U I | 1 2 4 5 |
| Agarre (no se bloquea) | H (o J+K pegado) | 3 |
| Especiales rápidos 1/2/3 | L M N | 6 7 8 |
| Súper / desesperado | O | 0 |
| Rodar · modo MAX · cambiar luchador | J+K · K+U · U+I | — |
| Pausa y lista de movimientos | P / Esc | |

## Movimientos
- Comandos: ↓↘→ (cuarto de círculo), ↓↙←, →↓↘ (dragón) + golpe. Cada luchador tiene **3 especiales**, **1 súper** (1 barra) y **1 ataque desesperado** (2 barras y poca vida, o en modo MAX; ↓↙← ↓↙← + U/I, o botón O).
- Combos: el directo enlaza con otros golpes y los golpes normales cancelan en especial o súper. El daño baja con cada golpe del combo.
- Golpe bajo (barrido) se bloquea agachado; golpe descendente (→ + U) se bloquea de pie.
- Contragolpe (+25 % daño) y choque de proyectiles.

## Desarrollo
```bash
npm install
npm run dev     # servidor local
npm run build   # genera dist/index.html (archivo único)
```
