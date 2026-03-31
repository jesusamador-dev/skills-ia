## Why

El proyecto nació enfocado en NestJS, pero ahora es un toolkit personal de skills y agentes que crecerá con cualquier tecnología. Las descripciones en `package.json` y `README.md` siguen diciendo "for NestJS projects", lo cual limita artificialmente la percepción del repo. El README además es público, así que debe seguir un formato estándar y profesional.

## What Changes

- Generalizar la `description` del `package.json` eliminando la referencia a NestJS
- Reescribir el `README.md` con un formato estándar para un paquete npm público:
  - Descripción general agnóstica de tecnología
  - Las secciones de uso se mantienen (install, list, status, update, remove)
  - La tabla de skills/agentes disponibles se mantiene como catálogo actual (NestJS sigue siendo el contenido de hoy, pero la descripción del proyecto no se limita a eso)
  - Eliminar framing de "para proyectos NestJS" del copy general
- Actualizar `keywords` en `package.json` para reflejar el alcance general

## Capabilities

### New Capabilities

_(ninguna — es un cambio de documentación/metadata, no de funcionalidad)_

### Modified Capabilities

_(ninguno — no hay specs existentes ni cambios de comportamiento)_

## Impact

- `package.json`: campos `description` y `keywords`
- `README.md`: reescritura completa
- Sin cambios en código, CLI, ni estructura de skills/agentes
