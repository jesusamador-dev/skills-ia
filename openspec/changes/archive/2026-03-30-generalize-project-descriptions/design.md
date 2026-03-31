## Context

El repo `@jesusamador/claude-skills` es un CLI que instala skills y agentes de Claude Code en proyectos. Actualmente el `package.json` y `README.md` lo describen como herramienta exclusiva de NestJS, pero el alcance real es más amplio — es un toolkit personal que crecerá con skills de cualquier tecnología.

El README es público (npm + GitLab), así que debe ser profesional y estándar.

## Goals / Non-Goals

**Goals:**
- Que la descripción del proyecto no limite artificialmente su alcance a NestJS
- README con formato estándar de paquete npm público
- Mantener el catálogo actual visible (NestJS es el contenido de hoy, pero no la identidad del proyecto)

**Non-Goals:**
- Reorganizar directorios o estructura de skills
- Agregar categorías/tags al catálogo
- Cambiar comportamiento del CLI
- Cambiar el nombre del paquete

## Decisions

**README formato estándar npm:**
Seguir la estructura convencional: título, descripción corta, instalación, uso, catálogo, cómo funciona, requisitos, licencia. Sin badges ni extras innecesarios por ahora.

**Mantener tablas de skills/agentes tal cual:**
El contenido actual sigue siendo NestJS — eso está bien. Lo que cambia es el framing general del proyecto, no el listado. Cuando se agreguen skills de otras tecnologías, las tablas crecen naturalmente.

**Keywords generalizados:**
Reemplazar keywords NestJS-específicos por términos más amplios, manteniendo "claude" y "skills" como anclas.

## Risks / Trade-offs

- [Menor descubribilidad NestJS en npm] → Aceptable. El público principal ya conoce el paquete; la generalización no pierde SEO significativo y abre la puerta a más relevancia futura.
