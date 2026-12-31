# Magic Battle Arena — preparación de publicación

## Instalar la actualización
- Para F152, aplicar sobre F140 y consultar ENTREGA-F152.md. Las cuatro dependencias recuperadas del historial se incluyen en este paquete. El protocolo LAN permanece en 14.
- Base: Fase 89 completa (parches 63, 64, 65–72, 73–80, 81–88 y 89 ya aplicados).
- Extraer el ZIP incremental en la raíz del repositorio y conservar todas las rutas, incluyendo `.github/workflows/`.
- **Importante:** el workflow Descomprimir anterior ejecuta `git reset -- .github/workflows`, por lo que no instalará los cambios nuevos de los workflows. Si se usa esa rutina, subir/confirmar manualmente los dos YAML nuevos a sus rutas originales desde GitHub (no hace falta sustituir Descomprimir).
- Ejecutar en `kof-arcade`: `npm ci`, `npm run check:release`. Esto incluye TypeScript, pruebas generales, Vite, Canvas y entrega HTTP.
- LAN protocolo 14 desde F140: actualizar las dos APK; no mezclar con versiones anteriores (protocolo 13 o 12).
- El ZIP no incluye APK, AAB, dependencias, archivos de firma ni claves.

## Android y firma
El workflow Build Android APK de este parche ejecuta el chequeo de lanzamiento, crea/sincroniza Android, registra el puente nativo LAN, realiza una prueba TCP local en JVM y compila el artefacto.
- Debug: conserva el secreto existente ANDROID_KEYSTORE (misma clave de depuración previa). Usarlo solo para pruebas.
- Lanzamiento: ejecutar manualmente Build Android APK y marcar release_bundle. Configurar en los secretos privados de GitHub RELEASE_KEYSTORE (base64 del archivo de firma), RELEASE_STORE_PASSWORD, RELEASE_KEY_ALIAS y RELEASE_KEY_PASSWORD; nunca incluirlos en un ZIP, README, repositorio ni chat. Reutilizar la clave oficial si ya se publicó la aplicación.
- El flujo de lanzamiento está diseñado para generar APK y AAB firmados. No fue ejecutado en GitHub durante este trabajo. No se garantizan el SDK objetivo, aceptación de tienda ni firma hasta comprobar el artefacto real. Si hay una versión publicada, comprobar identidad de firma y versionCode antes de sustituirla.
- Verificar en al menos dos Android físicos: controles, sonido, rendimiento, reconexión Wi-Fi, Android WebView, pausa/reanudación, almacenamiento, instalación y actualización sin perder progreso.

## Recursos y publicación comercial
- Inventariar y acreditar el origen/licencia de cada sprite, retrato, escenario, clip de voz, modelo, icono y sonido heredado antes de subir el juego a una tienda. El proyecto usa arte que ya existía en la base; este parche no certifica derechos de terceros.
- La resolución de salida de 3840×2160 no convierte el arte original en texturas 4K nativas. Falta redibujar el elenco y fondos con ilustraciones coherentes de alta resolución y hojas de animación dedicadas.
- Los temas nuevos y el rugido se sintetizan de forma original en el motor WebAudio, sin agregar grabaciones musicales externas. Voces originales nuevas, mezcla de estudio y tráiler siguen pendientes.
- Capturas generadas con Canvas del motor sirven como evidencia gráfica, no como prueba de rendimiento ni de interacción táctil.
- Revisar y publicar una política de privacidad definitiva con la identidad real del responsable, contacto y comportamiento verificado de la aplicación/distribución. No publicar el borrador sin revisar.

## F104 — continuación sobre F103
- Extraer F104 encima de F103; no sustituye las fases anteriores. El nuevo `check:release` incluye la verificación del service worker compilado. No se modificaron los YAML de CI de F103.
- Los 116 esfuerzos de combate originales sintetizados son no verbales; no equivalen a grabaciones de actores ni a nuevas líneas habladas.
- Web HTTPS: el juego puede guardar sus recursos de versión en CacheStorage tras una descarga explícita desde el menú. Requiere conexión inicial y almacenamiento suficiente. Probar instalación, actualización, recarga sin red y limpieza de caché en Chrome/Android e iOS compatibles; el APK no usa el service worker.
