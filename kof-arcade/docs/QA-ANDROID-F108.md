# Puerta de calidad — F108

Este control prepara MAGIC BATTLE ARENA para una futura publicación. No equivale a una certificación de Android, Google Play ni una autorización de derechos.

## Pruebas pendientes en dispositivos físicos
Registrar modelo, versión de Android, resolución, calidad, FPS observado, batería inicial/final, temperatura si el sistema la proporciona, resultado y captura. Usar al menos un dispositivo económico y uno de gama media, más uno de alto rendimiento para el perfil Ultra 4K si está disponible.

| Caso | Procedimiento y criterio de aceptación |
|---|---|
| Arranque y reanudación | Inicio frío, menú, selección, 10 combates seguidos, cambio de app y regreso; sin cierres, pantalla negra ni audio duplicado. |
| Memoria | Repetir selección y cambio de arena, incluir Brom y ambos jefes secretos. Observar memoria Android; las cachés acotadas no representan toda la RAM. No crecimiento sostenido después de volver al menú. |
| Resolución adaptable | En Pausa elegir HD/4K; activar/desactivar adaptación; comprobar dimensiones reportadas, estabilidad y legibilidad. La resolución no debe sobrepasar el perfil elegido. |
| Táctil | Pulsaciones simultáneas, defensa, desplazamiento, súper, transformación y menú. Probar relaciones de aspecto, navegación del sistema y orientación. |
| Combate | Aldric 20 (12+8), espadas 25, Brom 26. Probar guardia, invulnerabilidad, bordes, KO y reinicio. Comparar ambas calidades y modo clásico. |
| LAN | Dos teléfonos reales en misma red; también desconexión/reconexión. No declarar compatibilidad hasta verificar. |
| Audio y confort | Audífonos, altavoz, pérdida de foco, pausa, volumen, vibración, efectos reducidos y perfil clásico. |
| Offline | Instalada versión nativa, modo avión y vuelta del fondo. Web: HTTPS, primera descarga completa, cerrar pestañas, abrir sin red, actualizar en una nueva versión. |
| Sesión larga | 20–30 min, varias arenas/luchadores; comprobar estabilidad, calor y carga. No prometer 60 FPS ni 4K sostenidos si no se mide. |

## Antes de distribución pública
- Ejecutar `npm ci`, `npm run check:release` y construir el artefacto nativo en máquina con SDK/JDK compatibles. Conservar el log del paquete firmado y no incorporar claves al repositorio.
- Completar la ficha de aplicación, capturas del producto real y revisión de privacidad. Verificar requisitos de la tienda en el momento de presentar.
- Revisar los derechos de todos los recursos heredados, nombres, tipografías y clips. El inventario TSV contiene rutas, bytes y SHA-256; no acredita licencias. `node scripts/audit-assets.mjs` reproduce el inventario.
- Confirmar nombre/identidad del juego y que la publicación no confunda con marcas de terceros.
- No declarar aprobada una prueba no efectuada. Cerrar defectos críticos de controles, sincronización, compras (si se añaden) o pérdida de datos antes de lanzar.
