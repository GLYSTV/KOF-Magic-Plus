## Fases 90–103 | evolución de sistemas y preparación de lanzamiento

Base F89. Ahora incluye **Crónicas de la Arena** (6 capítulos con progreso local), galería de luchadores, duelos CPU 1/2/3, entrenamiento configurable, repetición local, dificultad Extremo, siete temas de batalla, mejoras de movimiento/ambiente y protocolo LAN 13. El dragón de Aldric conserva 20 golpes (12 + 8).

Ejecutar `npm ci` y `npm run check:release`. Para actualizar GitHub y preparar APK/AAB, consultar [guía de publicación](docs/PUBLICACION.md). No se ha verificado Android físico, firma de lanzamiento ni arte nuevo nativo 4K.

# MAGIC BATTLE ARENA — Fase 89 · Dragón de 20 golpes

Parche incremental **sobre Fase 88**. El Dragón de la Última Tormenta
de Rey Aldric pasa de 35 a 20 contactos reales: 12 de ascenso (incluida
la captura), 8 de descenso (incluido el remate). El contador, fases,
efectos, sonidos y daño por contacto corresponden al motor. Se conserva
el daño total del poder, su trayectoria, altura y comandos, así como
la Corona de las 25 Espadas. El protocolo LAN sube a 12: actualizar
ambos dispositivos antes de conectar. Consultar `FASE-89-CAMBIOS.txt`
para instrucciones, pruebas y limitaciones.

---

# MAGIC BATTLE ARENA — Fases 81–88 · Campos de batalla cinematográficos

Parche incremental **sobre Fase 80**. Veinte campos con luz, clima y sonido
ambiental según identidad, diez clásicos ahora con máscaras de movimiento,
animación con presupuesto por calidad, seis materiales de suelo e iluminación
de impactos local. Los tres jefes reciben crestas y detalles de armadura propios.
Sin cambios en controles, poderes, daño, motor, altura, protocolo LAN ni arte base.

En Pausa: Escenario animado, Sonido ambiental del escenario, Calidad de efectos
y perfil visual. En móvil comenzar con Anime equilibrado y calidad Baja.
La salida Ultra 4K es el buffer 3840×2160, no arte nativo redibujado.

**Validado:** 16/16 suites generales, 9/9 de Canvas real, TypeScript, build y
entrega HTTP de los 20 fondos. Ejecutar `npm run check:release` tras `npm ci`.
No se probó dispositivo Android ni navegador interactivo. Ver
`FASE-88-CAMBIOS.txt` y `FASE-88-PRUEBAS.txt` para alcance, pruebas y límites.

---

# MAGIC BATTLE ARENA — Fases 73–80 · Elenco completo y sonido de combate

Parche incremental **sobre Fase 72**. El acabado cel/tinta llega a los 24
luchadores restantes (26 seleccionables, contando a Aldric y Brom).
Cinco perfiles de movimiento, guardias y patadas articuladas con acabado
coherente, esquivas direccionales, nueve efectos elementales, retratos
de transformación y armadura cel sobre el rig de las tres formas de jefe.
Diez efectos sonoros originales con cinco timbres; música y voces previas
sin cambios. No añade poderes nuevos ni altera el motor.

En Pausa: **Sombreado cel y tinta · resto del elenco**, **Movimiento y
efectos cinematográficos**, **Sonidos de combate ampliados**. En teléfono,
empezar con Anime equilibrado y calidad de efectos Baja.

Validación: 15/15 suites generales, 8/8 suites de Canvas real. 384
comparaciones de poses del elenco restante, 50 variantes PCM originales,
26 retratos y tres formas de jefe. No se verificó Android físico ni
renderizado interactivo en navegador.

Consultar `FASE-80-CAMBIOS.txt` y `FASE-80-PRUEBAS.txt` para detalles,
instalación y limitaciones.

---

# MAGIC BATTLE ARENA — Fases 65–72 · Movimiento y cine anime

Parche incremental **sobre Fase 64**. Añade movimiento horizontal con
altura y anclaje conservados, señales de ataque/guardia, retratos de
transformación, cola animada del dragón, paletas de impacto, atmósfera,
roster más claro y presupuesto de efectos configurable desde Pausa.
No altera el motor de combate ni sustituye los dibujos originales.

En Pausa: elegir Anime equilibrado, Full HD o Ultra 4K; dejar marcado
**Movimiento y efectos cinematográficos** y seleccionar **Calidad de
efectos**. Para teléfonos, empezar con Anime equilibrado y Baja.
Clásico mantiene el render original. El buffer UHD no añade detalle
nativo a las ilustraciones existentes.

Resultados: 14/14 suites generales y 7/7 de Canvas real. Se corrigieron
solo las expectativas antiguas de daños de las cinco suites heredadas,
manteniendo el límite de 20 % ya existente en el motor. No se probó
Android físico. Ver `FASE-72-CAMBIOS.txt` y `FASE-72-PRUEBAS.txt`.

---

# MAGIC BATTLE ARENA — Fase 64 · Acabado anime de Aldric y Brom

Parche incremental **sobre Fase 63**. Rey Aldric (f1) y Brom (f2) reciben
un tratamiento de color con bandas cel, tinta interior y borde de luz
que conserva el canal alfa y la geometría de sus poses. No se reemplaza
ningún atlas ni se crean ilustraciones nuevas.

En Pausa, elegir un perfil Anime y **Sombreado cel y tinta · Aldric / Brom**
(activado de inicio). Puede desmarcarse sin perder los perfiles ni la
iluminación de Fase 63. En Clásico siempre se usa el dibujo original.
La preferencia es local. En LAN ajustar previamente en una pelea local.

Ver `FASE-64-CAMBIOS.txt` y `FASE-64-PRUEBAS.txt` para cambios, instalación,
pruebas y límites. Esta fase no modifica comandos, poderes ni balance.

---

# MAGIC BATTLE ARENA — Fase 63 · Base anime cinematográfica

Parche incremental sobre el ZIP recibido. La fase agrega cuatro perfiles en
**Pausa → Calidad visual**: Clásico, Anime equilibrado (predeterminado),
Anime Full HD (1920×1080) y Anime Ultra 4K (3840×2160). El 4K es resolución
del buffer de dibujo, no redibujo de los sprites; consume más memoria y
potencia. Para Android se recomienda Anime equilibrado de inicio.

Se añade iluminación de escena específica para día/noche, viñeta más ligera
y contactos de golpe con trazos angulares estilo anime. Sin cambiar las
mecánicas, los controles, poderes, estaturas, posiciones ni protocolo LAN.
Para elegir el perfil antes de jugar LAN, entrar en una pelea local y
ajustarlo en la pausa.

**Importante:** la copia recibida ya llevaba etiqueta Fase 63 y traía cinco
suites de daño fallidas. La fase no modifica damage.ts ni sus expectativas.
El historial Fase 62 de abajo describe otra revisión, no certifica los
resultados del ZIP recibido. Consultar `FASE-63-CAMBIOS.txt` y
`FASE-63-PRUEBAS.txt` para la instalación y resultados verificados.
La nueva base sincroniza package.json / lock y recupera tipos faltantes.

Desde `kof-arcade/`: `npm ci`, `npm run typecheck`, `npm run build`,
`npm test` (incluye los cinco fallos preexistentes) y, con el extra Canvas
instalado, `npm run test:render`. El comando `npm run check` se detiene
cuando una suite falla; usar `npm run build` por separado para comprobar la
compilación. Fase visual no publicada ni probada en Android físico.

---

# MAGIC BATTLE ARENA — Fase 62

Juego de combate con React + TypeScript + Canvas 2D, Vite y Capacitor. El
plantel conserva los 26 luchadores seleccionables de Fase 61 y los modos
existentes. Los IDs, gráficos, sonido, escenarios y controles no se reemplazan.

## Guía vigente Fase 62

| Brom: atajo de F | Técnica | Coste habitual |
| --- | --- | --- |
| F sola | Cólera Carmesí | 1 POW |
| Atrás + F | Juicio del Emperador | 2 POW; una vez gratis tras transformar |
| Abajo + F | Eclipse Carmesí | 1 POW |

Atrás significa alejar la palanca del rival: izquierda si miras a la derecha,
derecha si miras a la izquierda. Mantén la dirección y pulsa F. Sin energía
suficiente no se sustituye Juicio por Cólera. Con E, Cólera y Eclipse no
consumen el Juicio gratuito. Los comandos clásicos siguen siendo doble cuarto
adelante + A/C (Cólera), doble cuarto atrás + A/C (Juicio) y doble cuarto
adelante + B/D (Eclipse).

En MAX neutral, Cólera/Eclipse son gratis; Juicio cuesta 1 POW y termina MAX.
En Super Cancel desde un especial confirmado, Cólera/Eclipse cuestan 1 POW
en MAX o 2 fuera de MAX (solo desde especial marcado SC). Juicio en SC
requiere MAX y 2 POW, termina MAX. MAX2 conserva sus requisitos y comandos
clásicos: MAX activo, 1 POW, vida ≤ 20% y doble cuarto atrás + C+D (Brom
también 720° + C). Si coinciden MAX y transformación, se mantienen las reglas
de prioridad del motor.

**Rey Aldric:** F con 2 POW o una vez gratis tras transformar activa Dragón
de la Última Tormenta (20 impactos al ascender + 15 al caer); abajo + F
activa Corona de Espadas (25 impactos, 1 POW; gratis en MAX neutral). Aldric tiene sus propias técnicas. Los
poderes, porcentajes de daño, animaciones y estatura de Aldric permanecen.

### Controles vigentes
| Acción | Móvil | Teclado J1 | Teclado J2 |
| --- | --- | --- | --- |
| Movimiento | Palanca | A / D / W / S | ← / → / ↑ / ↓ |
| Golpes A B C D | A B C D | J K U I | 1 2 4 5 |
| Súper | F | F | 0 |
| Transformar | E | Espacio | Shift derecho |
| Burla | 😊 | C | tecla de acento grave |
| Guardia alta / baja | Atrás / abajo+atrás | Igual dirección relativa | Igual dirección relativa |
| Evasión / parada / MAX | A+B / A+C / B+C | J+K / J+U / K+U | 1+2 / 1+4 / 2+4 |
| Defensas propias | Sin botones dedicados actualmente | O / G / B / Y | Num− / Num÷ / barra inversa / = |

Abajo sin atrás agacha sin bloquear; abajo + C+D releva al compañero.
Consulta la lista de movimientos durante la pausa para las técnicas de cada
personaje. Fase 62 no agrega botones ni cambia la disposición de mandos.

### Desarrollo y comprobaciones
Desde `kof-arcade/` con Node 22 o superior:
```sh
npm ci
npm run dev
npm run check  # estructura, TypeScript, motor/render simulado y Vite
npm test       # suites de regresión, sin contar dos veces alias antiguos
npm run typecheck
```
Para las cuatro suites de Canvas real, instalar el único extra de prueba
en un directorio separado (no modifica el lock del juego), por ejemplo en Linux:
```sh
npm install --prefix /tmp/mba-canvas --no-save --package-lock=false @napi-rs/canvas@0.1.100
NODE_PATH=/tmp/mba-canvas/node_modules npm run test:render
```
Los workflows web y Android ejecutan estas comprobaciones antes del despliegue
o compilación nativa. Canvas no equivale a probar el teléfono físicamente.
La APK sigue usando la configuración Capacitor y la firma existente; el
secreto ANDROID_KEYSTORE es obligatorio en el workflow. LAN usa protocolo
11: ambos teléfonos necesitan Fase 62, no mezclar versiones.

### Instalar el parche Fase 62
Este parche incremental parte de Fase 61. Guardar respaldo. Mezclar
`kof-arcade/` y `.github/` en la raíz del repositorio (aceptar reemplazos).
Si se utiliza el workflow Descomprimir, el ZIP debe llamarse
`KOF-Magic-Plus.zip` y sus primeras carpetas deben ser esas, sin envoltorio
KOF-Magic-Plus-main. Ejecutar Descomprimir, esperar el commit, luego ejecutar
Deploy to GitHub Pages manualmente; para APK, Build Android APK.
Verificar que debajo del combate aparezca Fase 62 y renovar ambas APK en LAN.

## Historial anterior (referencia, no guía vigente)

Las notas siguientes se preservan como registro de etapas antiguas; los
comandos, tecnologías y cifras que contradigan la guía Fase 62 están
superados. Los documentos FASE-*.txt conservan el historial.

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
