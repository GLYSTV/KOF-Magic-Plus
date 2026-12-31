# MAGIC BATTLE ARENA — Fases 137–140
**Base:** F136 completa, commit local ce6df69. Versión del proyecto Android: 1.0.140.
ZIP incremental para extraer desde la raíz del repositorio, preservando rutas. No incluye dist, proyecto Android generado, node_modules, APK, AAB, ni claves.

## Cambios
- **F137.** Los botones de un ataque normal confirmado dejan de formar accidentalmente un acorde con el siguiente ataque; A+B, B+C, A+C y C+D deliberados conservan su función. Se conserva la dirección de una pulsación guardada en cola. La siguiente técnica normal puede cambiar de pie a agachado o viceversa según su comando.
- **F138.** Las rutas personales antes sugeridas sin validar se sustituyeron por rutas comprobadas mediante entradas al motor. 26 seleccionables y tres jefes, cada uno con una cadena exclusiva y un remate existente. No se agregaron movimientos con daño nuevo; se recombinaron los existentes y se corrigió su enlace. La guía usa el ID exacto del movimiento, no un ID genérico de súper. Los controles de combate se mantienen; el protocolo LAN pasa a **14**, obligatorio en ambos clientes.
- **F139.** Entrenamiento: distancia inicial, cerca del centro, esquina derecha o izquierda; reinicio conserva la posición elegida. La guía alterna apertura, cadena y ruta con remate, muestra pasos conectados y ofrece un botón de remate en entrenamiento por el mismo comando rápido que el teclado. La distribución táctil del panel se adapta a paisaje con filas compactas desplazables. Los modos competitivos no reciben este botón.
- **F140.** El remate personal solo celebra la secuencia exacta confirmada. Los anillos de tinta de contacto distinguen el remate de un golpe normal y el contragolpe real, en ambos sentidos. Se respetan los modos clásico, cinemática desactivada y efectos reducidos. No se rehicieron ilustraciones, voces, escenarios ni texturas.
- Se conserva el contrato de 20 impactos del dragón de Aldric (12 subida + 8 caída), 25 de espadas y 26 de Juicio de Brom, así como las alturas, paletas, posiciones de cámara y daño base existentes. Los enlaces corregidos sí pueden cambiar las rutas y el daño acumulado de un combo respecto a F136.

## Verificación reproducible
```sh
cd kof-arcade
npm ci
npm run check:release
```
- Resultado: 27/27 suites generales y 17/17 suites Canvas heredadas aprobadas. La suite Canvas F140 se ejecutó aparte (aprobada): total 45 suites. Se repitieron individualmente las pruebas ampliadas F140 de combos y F103 de UI y la compilación final.
- Antes de corregir: auditoría preliminar en F136 con 26 seleccionables y rival Reina del Hielo; 2/26 completaban la ruta y el remate anunciados en centro y esquina. Después: test-f140-combos.ts ejecuta 116 secuencias (29 × ambos sentidos en centro y esquinas) y 841 duelos (29 × 29, inicio cercano, rival sin defensa, potencia inicial estándar y sin recarga de entrenamiento). Se verifica la secuencia completa de movimientos confirmados, no la conexión de todos los impactos secundarios del remate.
- Comprueba además que los acordes intencionales sobreviven, cambios de altura, reinicios, ausencia de activaciones falsas y posiciones exclusivamente en práctica.
- test-f140-render.mjs: 58 combinaciones de actor/dirección con cambios RGBA verificables para remates y contraataques, sin mutar el efecto ni el contexto; prueba de contraataque real. La prueba no mide FPS Android.
- test-f103-ui.mjs: ocho pantallas React renderizadas a HTML, incluida práctica y duelo; verifica que los atajos de práctica no aparecen fuera de ese modo.
- npm run typecheck, npm run build, HTTP, offline worker VM: completados. HTTP cubre los veinte escenarios y recursos públicos; offline verifica 250 recursos por SHA-256.
- Capacitor add + sync en carpeta temporal: 251 archivos web idénticos por SHA-256; appId com.glystv.kofarcade, versionName 1.0.140, versionCode local de prueba 140. El versionCode real del workflow depende de su configuración y debe ser creciente para una actualización.
- Inventario multimedia F108: regenerado y comparado; 270 archivos, misma lista y hashes. No acredita titularidad ni licencias.

## Pendientes que requieren recursos o un dispositivo real
1. Generar/firmar APK y AAB con el pipeline GitHub existente; la máquina actual no dispone del SDK Android/adb. Validar firma y actualización de una instalación previa; no se publicó nada.
2. Prueba de controles táctiles, FPS, calentamiento, memoria, red LAN y reconexión, audio, pausas, guardado en dos Android físicos. La prueba navegador local no pudo iniciar Chromium (lanzador presente, ejecutable ausente); HTML, Canvas y simulación del motor no sustituyen esta prueba.
3. Redibujar hojas de animación y fondos en alta resolución nativa cuando sea posible. La solicitud a la herramienta de ilustración volvió con error HTTP 403; no se sustituye arte por imágenes no verificadas. UHD significa salida del render a 3840×2160, no que las fuentes sean todas 4K nativas.
4. Acreditar los derechos de los recursos heredados, completar privacidad, ficha de tienda y materiales de publicación. No se generaron grabaciones de voz ni música nueva.
5. Pruebas de balance con jugadores reales, incluyendo defensas, rivales móviles y combos bajo presión. Las 841 pruebas son una matriz neutral de contacto, no certificación de combos inevitables en competición.
