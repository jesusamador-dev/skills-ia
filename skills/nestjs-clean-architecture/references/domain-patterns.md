# Patrones de dominio

## Bases compartidas (estructura sugerida)

Un kernel compartido suele ofrecer, p. ej. bajo `src/shared/domain/`:

- `entities/base.entity.ts`: contrato de identidad.
- `aggregates/base.aggregate.ts`: acumulación de eventos.
- `value-objects/base.value-object.ts`: base de VO.
- `errors/base.error.ts`: constructor y código de error.

Localiza las clases base equivalentes del proyecto y lee la implementación del concepto cercano (por ejemplo un VO de validación como `EmailAddress`) antes de copiar una plantilla. Las firmas de `create`, `fromPrimitives` y `toPrimitives` dependen del modelo.

## Invariantes

Entidades: constructor privado, factories y métodos que expresen transiciones válidas. La capa de aplicación orquesta I/O; las reglas puras viven en entidad, VO, política o servicio de dominio. Una factory de rehidratación no genera nuevos ids/eventos/fechas ni vuelve a ejecutar efectos de creación; mantiene invariantes estructurales y define cómo tratar datos históricos inválidos.

VOs: el `Object.freeze` de la base es **superficial**. Evita referencias mutables a arrays, objetos y `Date`; realiza copia defensiva y, cuando corresponda, congelado profundo o devuelve copias. Valida números no finitos, límites, precisión monetaria y fechas/zonas según el contrato. Prueba que mutar entrada o salida no altera el valor.

Usa tipos decimales/monetarios existentes para cálculos monetarios; no pierdas precisión con `toNumber()` sin justificar el contrato de salida. Los casts de enum no validan datos externos.

## Errores

Una clase base `DomainError` (nómbrala según tu proyecto) debería exigir `message` y `httpStatus: number`, además de `code` **en la instancia**. No importes `HttpStatus` de NestJS al dominio. Ejemplo con ese contrato:

```typescript
import {DomainError} from '@shared/domain/errors/base.error'; // ruta ilustrativa

export class InvalidConfidenceError extends DomainError {
  readonly code = 'INVALID_CONFIDENCE';

  constructor() {
    super({message: 'La confianza debe ser un número finito entre 0 y 1', httpStatus: 400});
  }
}
```

Contexto y mensajes no contienen secretos ni payloads personales completos. Reutiliza errores existentes cuando representan exactamente la misma condición; no traduzcas un fallo desconocido de infraestructura a un error de negocio arbitrario.

Ports: interfaces y Symbols en dominio, datos del dominio sin SDK/Prisma/DTOs HTTP. Los servicios puros se instancian desde composición; no necesitan decoradores de NestJS en dominio.
