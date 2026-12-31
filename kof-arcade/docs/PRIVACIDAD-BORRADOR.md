# Magic Battle Arena — borrador de información de privacidad

**Pendiente de completar y revisar antes de publicación.**
Responsable: [nombre del desarrollador o empresa].
Contacto: [correo de soporte real].

La aplicación permite jugar sin crear una cuenta en los modos locales. En el código revisado, las preferencias gráficas, de sonido y controles, estadísticas, récords y progreso de historia se guardan en el almacenamiento local del navegador o WebView. La repetición de un combate se mantiene en memoria durante la pantalla de resultados; en esta versión no se guarda de forma permanente.

El multijugador por Wi-Fi usa una conexión directa entre dispositivos en la misma red. Intercambia información necesaria para identificar la versión, equipos, escenario y comandos de combate. La dirección IP local se utiliza para abrir o unir una sala. El jugador debe conectar con una persona de confianza en su red local.

En la versión de código inspeccionada no se añadieron servicios de publicidad, analítica ni cuentas nuevas. Antes de publicar, comprobar también cualquier SDK, distribución, página de alojamiento o servicio externo incorporado y describirlo de acuerdo con su funcionamiento real.

El usuario puede borrar las preferencias y datos guardados mediante las herramientas de almacenamiento de su dispositivo o navegador; esa acción puede eliminar también el progreso del juego.

Fecha de actualización: [fecha final de publicación].

F104: en la versión web HTTPS, se usa CacheStorage para guardar los recursos estáticos del juego. La descarga completa se inicia por decisión del usuario. No se envían preferencias, estadísticas ni voz a servicios externos por esta función. El audio nuevo de esfuerzos de combate se sintetiza localmente sin grabar el micrófono. Borrar datos del sitio puede eliminar los recursos descargados y el progreso. El APK empaquetado no registra el service worker.
