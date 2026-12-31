# Entrega Android — versión 1.0.112

El paquete incremental contiene la **configuración**, no el APK ni un AAB firmado.

## En GitHub

1. Aplicar el ZIP sobre F108, respetando las rutas originales, incluida `.github/workflows/android-apk.yml`.
2. Conservar los secretos de firma que ya usa el proyecto. No subir claves ni contraseñas al repositorio ni al ZIP.
3. Ejecutar el flujo «Build Android APK» con `release_bundle=false` para pruebas internas. La rama main conserva el disparador automático ya existente.
4. Cuando se disponga de las claves de lanzamiento y autorización de los medios, usar `release_bundle=true` para APK/AAB de lanzamiento. La firma debug no debe considerarse la firma de tienda.
5. Descargar los artefactos existentes `KOF-Arcade-Android-debug` o `Magic-Battle-Arena-release`. Contienen los paquetes, `SHA256SUMS` y `BUILD-INFO.json`. En el directorio extraído, `sha256sum -c SHA256SUMS` comprueba la integridad.

El nombre de paquete no cambia. El versionCode sigue el número de ejecución de este mismo workflow, tal como en la versión anterior. Antes de una distribución en tienda, confirmar que es superior al último versionCode publicado; si hubo otra línea de compilación, ajustar con cuidado. No reemplazar la identidad de firma de una versión instalada.

## Qué verifica la CI
- Validación y build web, pruebas generales y de Canvas/HTTP/offline.
- Generación Capacitor, configuración de versión, registro LAN y Java loopback.
- Compilación Gradle; apksigner verifica la APK, aapt comprueba appId y versión; jarsigner verifica el AAB de lanzamiento.
- Comprobación de los hashes de los paquetes publicados como artefactos. Hash no sustituye firma ni prueba de ejecución.

## Qué falta comprobar
Android físico y rendimiento real, estabilidad y modo de confort según QA-ANDROID-F108.md; permisos/licencias de los medios existentes, requisitos actualizados de tienda, identidad y claves reales. No se afirma haber publicado ni firmado nada desde este entorno. No se cambió el SDK objetivo heredado; deberá revisarse para los requisitos de distribución en el momento de publicar.
