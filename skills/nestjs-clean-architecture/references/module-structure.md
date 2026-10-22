# Crear o ampliar un módulo

La estructura de cuatro capas está en `SKILL.md`. Los módulos NestJS son composición; un handler de aplicación usa ports, nunca un adapter de infraestructura directamente. No crees módulos, ports o capas vacías que el caso de uso no necesita.

1. Identifica el bounded context dueño de la regla y los contratos con otros contextos. Consulta implementaciones vecinas y exports existentes antes de introducir abstracciones nuevas.
2. Modela invariantes en entidad/VO/servicio puro; define ports que expresen las operaciones requeridas y reciban scope y contexto transaccional cuando corresponda. Lee [domain-patterns.md](domain-patterns.md).
3. Implementa el caso de uso CQRS con entrada tipada, autorización contextual, errores y resultado explícitos. Lee [cqrs-patterns.md](cqrs-patterns.md).
4. Implementa adapters que conviertan datos a dominio, apliquen scope en reads/writes y respeten transacciones. Para persistencia lee la skill `prisma-database-patterns`.
5. Expón transporte con DTOs, guards globales y buses; lee [presentation-patterns.md](presentation-patterns.md).
6. Registra providers/exports/imports en el árbol existente. Lee [di-wiring.md](di-wiring.md); no dupliques servicios de estado o consumidores al exportarlos.
7. Usa los generadores del proyecto (si existen) cuando la plantilla corresponde al cambio; inspecciona el diff generado y completa lógica y tests de comportamiento. Un scaffold no constituye implementación terminada.

La validación relevante combina tests del dominio/caso de uso, contrato HTTP si cambia transporte/seguridad y un smoke test de composición cuando cambia DI. La compilación TypeScript no detecta todos los fallos de resolución de NestJS.
