# Auditoría profesional — Fase 185

## Hallazgo corregido
El proyecto conservaba `scripts/test-f88-http.mjs` y
`scripts/test-f104-offline.mjs`, pero `package.json` no exponía los comandos
`test:http` y `test:offline`. Además, `check` terminaba después del build y no
invocaba esas dos verificaciones. Esto dejaba fuera del chequeo normal dos
controles descritos por el historial del proyecto.

## Corrección
Se restauran ambos comandos y se conectan al flujo `check` después de `build`.
`check:release` continúa incluyendo las suites Canvas.

## Riesgos y trabajo aún pendiente
- La compilación TypeScript/Vite y los tests HTTP/offline deben ejecutarse con
  dependencias instaladas; no se certifican en esta sesión.
- Falta probar el juego en Android físico y medir FPS, memoria, latencia de
  controles, audio y reconexión LAN.
- Falta inspección visual manual del elenco completo, de cada animación y de
  todos los escenarios a distintas resoluciones.
- Falta revisar licencias y procedencia de cada recurso heredado antes de una
  publicación comercial, así como completar la política de privacidad.
- La salida de buffer 3840×2160 no equivale a sprites y fondos dibujados
  originalmente en 4K.

## Comandos de verificación
Desde `kof-arcade/`:

```bash
npm ci
npm run check:release
```

El comando ejecuta validación estática, TypeScript, suites generales, build,
HTTP, offline y suites Canvas.
