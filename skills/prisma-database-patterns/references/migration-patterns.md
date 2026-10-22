# Migraciones seguras

Lee `prisma.config.ts`, el schema del BC y sus relaciones/constraints afectadas. Sigue los tipos, mapeos y estrategia de identidad de ese contexto: existen modelos globales y modelos sin soft delete; no agregues tenant/timestamps/UUID solo por plantilla.

## Preparación y revisión

1. Define el cambio de contrato y compatibilidad con instancias anteriores, consumidores y datos existentes.
2. Genera SQL para revisar en una base local descartable con el comando de migración del proyecto (script de `package.json`, Taskfile…), p. ej. `prisma migrate dev --create-only --name <nombre>`. `migrate dev` puede detectar drift y pedir reset; no aceptes reset de datos compartidos.
3. Inspecciona SQL, constraints, índices, defaults, locks y volumen del backfill antes de aplicar. No edites migraciones ya aplicadas.
4. Aplica en la base local y regenera con el comando del proyecto (p. ej. `prisma generate`); ajusta adapters/mappers y verifica tipos, tests afectados e integración cuando haya constraints, SQL o migración de datos.
5. Despliegues usan `migrate deploy`, no `migrate dev` ni `db push`. Revisa el comando/entorno de despliegue existente antes de ejecutarlo; una edición de schema no autoriza una mutación de producción.

## Cambios incompatibles

- Agregar un campo obligatorio a tablas con datos requiere un default **válido para negocio** o nullable → backfill → constraint. No inventes un valor para satisfacer la migración.
- Para despliegue gradual, expandir → código compatible/dual write cuando corresponda → backfill por lotes idempotentes → verificar → retirar usos antiguos → contraer. No elimines el campo viejo mientras existan escritores antiguos.
- Un rename de propiedad TypeScript puede conservar la columna con `@map`; un rename SQL directo es viable si la compatibilidad de despliegue lo permite. No impongas copia/eliminación universal.
- Evalúa duplicados antes de crear UNIQUE; registros huérfanos antes de una FK; precisión/rango al cambiar tipos; duración de locks y presupuesto de conexiones.
- Prisma no genera down migrations automáticamente. Documenta recuperación concreta: rollback seguro o forward-fix, respaldo y restauración verificables si hay pérdida irreversible. Revertir código no recupera datos borrados.

`db push`, `db reset` y seeds son mutaciones; reserva reset para bases descartables dentro del alcance autorizado. No uses `migrate resolve` hasta verificar el SQL realmente aplicado y el estado deseado: marca historial, no ejecuta la reparación.
