# KOF Arcade — KOF Magic Plus

Juego de peleas 3 contra 3 hecho con React + Canvas + Vite. Luchadores originales: 26 en el plantel.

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
npm run build   # genera dist/ (index.html + carpeta assets)
```


## Estado de compatibilidad Android (revisión 2026-12-15)
- Se reforzaron los controles táctiles con captura de puntero para evitar que un botón quede presionado o se suelte al deslizar el dedo fuera de él.
- Se añadieron metadatos móviles, bloqueo del zoom accidental y estilos para pantalla completa y áreas seguras.
- Vite usa rutas relativas (`base: "./"`) para que los recursos puedan cargarse desde un WebView Android además de GitHub Pages.
- **Importante:** este repositorio todavía es una aplicación web React/Vite. No contiene proyecto nativo Android/Gradle ni configuración Capacitor; por tanto, estos cambios no constituyen todavía una APK instalable. La conversión a APK requiere agregar el contenedor Android y compilarlo con Android SDK.


## Compilación Android automática

El flujo de GitHub Actions ahora prepara el contenedor Android con Capacitor y compila una APK de depuración. Después de subir el proyecto a la rama `main`, abre **Actions**, entra en la ejecución más reciente y descarga el artefacto **KOF-Arcade-Android-debug**. La APK `app-debug.apk` es para pruebas; no es todavía una versión firmada para Play Store.

## Actualización Fase 4 — Rey Aldric

Esta entrega personaliza exclusivamente al personaje `f1` (Rey Aldric), sin cambiar las definiciones de los otros 29 luchadores:

- **Rayo Real:** proyectil rápido de energía azul (↓ ↘ → + A/C).
- **Ascenso del Trueno:** golpe ascendente con lanzamiento y protección durante el inicio (→ ↓ ↘ + A/C).
- **Corte de la Tormenta:** ataque de tres impactos con avance (↓ ↙ ← + B/D).
- **Carga Celeste:** embestida de alto daño que consume una barra (↓ ↘ → + B/D).
- **Juicio del Rey Celestial:** súper de proyectil que consume una barra.
- **Última Tormenta:** definitivo de mayor daño que consume dos barras y conserva la condición de activación de desesperación del sistema.

La instalación de dependencias no terminó dentro del tiempo de esta ejecución; por eso no se declara una compilación TypeScript/Vite verificada. Ejecuta el workflow de GitHub Actions después de subir esta versión y comparte el resultado si aparece un error.

\n## Fase 9 — IA de combate mejorada (Android/web)\n\n- CPU con reacción defensiva limitada por dificultad y enfriamiento.\n- Esquiva/rodada situacional cuando el rival inicia un movimiento cercano.\n- Bloqueo alto/bajo y retirada según distancia.\n- Castigo de recuperación del rival con golpes o agarres.\n- Comportamiento más defensivo cuando la vida de la CPU es baja.\n- Conserva los controles táctiles y los comandos existentes.\n\nLa compilación debe ejecutarse en GitHub Actions para validar dependencias y APK.\n

## Fase 27 — Cuerpo completo, defensas especiales y selección coherente

- **Cuerpo completo para los 28 luchadores sin atlas propio** (`src/game/body.ts`): el arte pintado de la lámina (`body_sheet.webp`, recortes con fondo transparente) se une a piernas animadas por esqueleto (caminar, saltar, agacharse, golpear, caer, levantarse, victoria y derrota). Ya no aparece el muñeco geométrico. Aldric y Brom conservan su atlas de poses.
- **La tarjeta de selección usa la misma lámina**, así que el personaje se ve igual en el menú y en combate.
- **Defensas especiales funcionales** (`src/game/defenses.ts`): cada luchador usa las 3 defensas de su manual (4 en Torbellino) con teclas **F / G / B / Y** (J2: Num− / Num÷ / \\ / =) y botones D1–D3 en el móvil. Tipos: barrera, aura, esquiva, parada con contraataque y ráfaga repulsora; cada una con su enfriamiento y efecto visual. La CPU también las usa.
- Estelas de golpe, auras y brazos extendidos al atacar.
- Limpieza: se eliminaron las láminas duplicadas sin uso.
