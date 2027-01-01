# Fase 188 — Robustez de recortes de atlas

La comprobación anterior (F187) protegía los índices fuera del arreglo, pero un índice existente también puede contener coordenadas de recorte obsoletas que excedan el bitmap. La ruta de dibujo ahora valida x/y/ancho/alto frente a `naturalWidth` y `naturalHeight` antes de llamar a `cleanFrame`.

Los cuadros de acción defectuosos regresan al cuadro idle. Si el idle también es inválido, el renderizador devuelve `false` para que el sistema superior pueda resolver la representación sin provocar un `drawImage`/Canvas con dimensiones fuera de rango.

Auditoría estática adicional de los 25 atlas generales y sus hojas extra: no se encontraron recortes fuera de los límites de los archivos WebP. Esto no sustituye la inspección visual de cada pose ni una prueba de navegador/Android.
