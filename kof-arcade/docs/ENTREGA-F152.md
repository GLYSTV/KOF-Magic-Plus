# MAGIC BATTLE ARENA — F141–152 · 1.0.152

**Base:** F140 completa, commit local 09aa27f. Extraer el ZIP incremental desde la raíz del repositorio GitHub. No reemplazar el proyecto entero. Los contenidos no incluyen node_modules, dist, APK, AAB, proyecto nativo generado, claves ni recursos descargados.

## Cambios por fase

- **141–142, combate legible:** seis siluetas diferenciadas de contacto — bloqueo, guardia rota, defensa perfecta, barrera, parada y absorción por armadura — en el lugar real de colisión. Los efectos se orientan con el defensor, conservan las paletas elementales cuando corresponde y desaparecen dentro del tiempo ya existente; mantienen el modo clásico y la preferencia de efectos reducidos.
- **143, Foley original:** cinco sonidos cortos de defensa/armadura, cada uno en cinco perfiles de peso y agilidad. La simulación activa el sonido solo al confirmar el resultado. Usa el bus de efectos, caché acotada y polifonía existentes; al desactivar sonidos mejorados se conserva el sonido de bloqueo original. No contiene música, voces ni grabaciones añadidas.
- **144, entrenamiento:** último contacto, movimiento, lado y resultado confirmado. Se corrige el aviso de falla de guardia por altura que antes se perdía al limpiar el estado de bloqueo. El diagnóstico no se muestra ni se registra en encuentros competitivos y se limpia al mover/reiniciar la práctica.
- **145–147, cuadro de 8 o 16 equipos:** parejas completas, avance exclusivo de los ganadores y resultados explícitamente simulados para cruces CPU–CPU. El usuario juega tres o cuatro rondas, como antes, pero su siguiente rival ahora proviene del cuadro. Una derrota termina el cuadro; la opción Nuevo cuadro comienza desde la primera ronda con el mismo equipo y configuración inicial. Se conservan el Torneo Arcade y sus reglas; no se implementó competición multijugador en eliminatorias.
- **148, interfaz:** presentación con nombre de ronda, resultados de cada etapa, ruta con estados Superada/Eliminado/Pendiente y detalle desplazable de cruces reales y simulados. El indicador de progreso no aumenta por una derrota.
- **149, historial:** título de eliminatorias separado de los títulos del Torneo Arcade. Se migran estadísticas v1/v2 válidas, se sanea información malformada y se guarda fuera del actualizador de estado React; los resultados simulados de la CPU no suman victorias históricas. Los dos requisitos de desbloqueo existentes siguen siendo 10 victorias históricas y 3 títulos del Torneo Arcade. No se guarda el cuadro a medias al cerrar la aplicación; sí los resultados confirmados.
- **150, escenarios:** luz mate de impacto anclada a las coordenadas confirmadas — no al centro genérico del torso — en los 20 campos de batalla y las tres calidades. Trazos cortos según material, menor intensidad en suelo blando y sin luz de un contacto aéreo alto. Se conservan las fuentes gráficas, dimensiones del piso y cámara.
- **151–152, integridad y regresiones:** verificación temprana de archivos de prueba, dependencias indispensables, nuevas pruebas del motor/Canvas/estadísticas y actualización de release.json. Se suministran además las cuatro versiones exactas recuperadas del historial Git F140 para sustituir los correctivos parciales anteriores:
  - kof-arcade/src/game/strikeArt.ts
  - kof-arcade/src/game/transformationArt.ts
  - kof-arcade/src/game/awakeningAudio.ts
  - kof-arcade/scripts/test-f128-render.mjs

No se editaron las definiciones de ataques, daño, alturas, control táctil, duración de secuencias ni protocolo LAN 14. Dragón de Aldric: 20 impactos (12 ascenso y 8 caída); espadas: 25; Juicio de Brom: 26. Se conserva el appId com.glystv.kofarcade y compatibilidad con el mecanismo de actualización Android (la firma y versionCode reales dependen del pipeline).

## Pruebas efectuadas
- `npm run check:release`: **28/28 suites generales y 19/19 suites Canvas, 47/47 en conjunto**, además de validación estática, TypeScript, Vite, HTTP y trabajador offline. El texto final del selector se verificó repitiendo HTML, TypeScript, Vite, HTTP y offline.
- El ZIP se verificó extrayendo sobre un snapshot Git de F140 al que se le habían retirado los cuatro archivos anteriores. Las 593 rutas resultantes coinciden byte por byte con el árbol de trabajo F152; el candidato pasó validación estática y TypeScript. Se comprobó también que el ejecutor detecta explícitamente la falta de test-f128-render.mjs antes de iniciar una suite. Esta prueba no certifica otras copias de F140 que tengan cambios adicionales desconocidos.
- Se reutilizaron las dependencias instaladas de la copia local; `npm ci` se recomienda en GitHub, no se ejecutó de nuevo en esta sesión.

## Repetir pruebas
```sh
cd kof-arcade
npm ci
npm run check:release
```
- La suite test-f152-render.mjs ejecuta 348 colisiones y comprueba el punto de intersección, dirección, identidad, exactamente un evento de sonido defensivo, píxeles distintos y repetibles, restauración del contexto Canvas, stateHash y exclusión del diagnóstico en modo competitivo. Prueba también la falla de guardia baja del entrenamiento y su reinicio.
- Las 60 comprobaciones de suelo recorren 20 escenarios por 3 calidades, garantizan que la luz está en el piso y en el contacto real, y descartan el contacto aéreo alto.
- test-f152-systems.ts recorre cuadros completos de 8 y 16 equipos (7/15 Cruces), derrota en cada ronda, ascenso de ganadores, campeón, rechazo de resolución duplicada, migración de historial, bloqueo del almacenamiento y conservación de desbloqueos.
- test-f80-audio.ts comprueba 85 variantes PCM originales (17 × 5) deterministas, con amplitud acotada, final a cero y sin clipping. No mide la mezcla o latencia de Android.
- test-f103-ui.mjs verifica once estados/pantallas React por render a HTML, incluido resultado ganado/perdido de eliminatorias y aislamiento de práctica.
- test-f140-combos.ts conserva 116 ejecuciones de ruta y 841 duelos neutrales (29 × 29), incluyendo los jefes.
- Se comprobó visualmente una composición de seis resultados defensivos exportada por el render del juego en Canvas real (no captura de un teléfono).

## Limitaciones
- No hay SDK Android/adb; el lanzador Chromium instalado carece de ejecutable. No se pudo generar/firmar APK ni probar la interfaz interactiva en navegador o Android. No se publicó nada en GitHub ni en la tienda. Los resultados Canvas y HTML no demuestran interacción táctil, rendimiento en teléfono o reconexión Wi-Fi física.
- No se redibujaron en 4K nativo las hojas ni los fondos. La opción UHD existente renderiza a 3840×2160; la resolución del arte fuente no cambia. Pendiente prueba física de FPS, audio y memoria, equilibrio con rivales activos, nuevas animaciones/arte original de alta resolución, voces y documentación de titularidad/publicación.
