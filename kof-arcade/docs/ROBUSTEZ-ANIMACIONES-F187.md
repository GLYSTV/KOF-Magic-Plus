# Robustez de animaciones — Fase 187

## Problema
El renderizador accedía directamente a `frames[fi]` y `foot[fi]`. Un índice fuera de rango podía producir datos indefinidos al preparar el recorte y el anclaje del sprite.

## Corrección
Antes de extraer el rectángulo del atlas, se valida que el cuadro exista y que su ancla sea numérica. Si no, se abandona la hoja extra y se usa el cuadro de reposo válido del atlas principal (o el cuadro 0 como último respaldo).

## Alcance
La protección cubre atlas principales y atlas extra de transformación. No altera la selección normal de movimientos ni las propiedades de combate.

## Verificación
La prueba `test-f187-animation-frame-guard.mjs` verifica la presencia y el orden de la protección antes del acceso al cuadro. Es una prueba estática; no sustituye una prueba visual de todas las animaciones ni la compilación completa.
