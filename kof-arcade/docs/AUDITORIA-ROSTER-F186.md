# Auditoría del roster — Fase 186

## Resultado estructural

- La tabla contiene 31 fichas base.
- Hay 5 IDs retirados de selección y 26 luchadores seleccionables.
- 25 luchadores usan atlas en `SHEETS`; Brom (`f2`) usa un renderizador dedicado con atlas propio y recurso de reserva.
- Los 25 atlas generales tienen archivos importados presentes.
- Se comprobaron las longitudes de `frames`, `foot` y `mult`: cada cuadro tiene su ancla y su factor de escala.
- Los atlas conservan sus cantidades reales de cuadros; no todos tienen exactamente 38. El comentario anterior se actualizó para evitar esa afirmación incorrecta.

## Alcance de la validación

La prueba `scripts/test-f186-roster-completeness.mjs` comprueba estructura, cobertura e integridad de referencias. En una inspección independiente de los recursos de imagen, las coordenadas de los cuadros de los atlas generales se contrastaron con las dimensiones reales de sus imágenes y no se encontraron rectángulos fuera de los límites.

Esta fase no certifica la calidad artística de cada pose en pantalla, ni el ritmo de animación, ni la lectura de impactos en todos los dispositivos. Eso requiere revisión visual en ejecución. Tampoco certifica compilación completa o pruebas Canvas/Android: dependen de instalar las dependencias y ejecutar el pipeline completo.

## Seguridad de cambios

No se alteraron escalas de estatura, datos de combate, daño, cajas de colisión, comandos, IA ni parámetros de los tres jefes. El cambio de runtime es sólo una corrección documental; el resto añade cobertura de pruebas.
