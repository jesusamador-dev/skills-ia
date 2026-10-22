# Structural Patterns — Detailed Reference

## Adapter (Wrapper)

**Propósito**: Permitir colaboración entre objetos con interfaces incompatibles.

**Problema**: Tu sistema usa formato X, pero necesitas integrar una librería/API que usa formato Y. No puedes modificar la librería.

**Solución**: Un adapter wrappea el objeto incompatible, implementa la interfaz que tu código espera, y traduce las llamadas internamente.

**Estructura**:

```
Object Adapter (composición — más flexible):

┌────────┐     ┌───────────┐     ┌─────────┐
│ Client │────▶│  Adapter  │────▶│ Service │
│        │     │ implements│     │ (3rd    │
│        │     │ ClientIF  │     │  party) │
└────────┘     └───────────┘     └─────────┘

Class Adapter (herencia múltiple):

┌────────┐     ┌───────────┐
│ Client │────▶│  Adapter  │
│        │     │ extends   │
│        │     │ Client +  │
│        │     │ Service   │
└────────┘     └───────────┘
```

**Cuándo usar**:

- Integrar clases con interfaces incompatibles
- Reutilizar subclases sin funcionalidad común añadible al padre
- Agregar capacidades faltantes dinámicamente

**Pros**: Single Responsibility (separar conversión de lógica). Open/Closed.
**Contras**: Complejidad adicional. A veces es más simple modificar la clase directamente.

**Relaciones**: Bridge se diseña desde el inicio; Adapter retroadapta. Decorator mantiene interfaz; Adapter cambia interfaz. Proxy misma interfaz; Adapter diferente. Facade trabaja con subsistemas completos; Adapter con un solo objeto.

**Uso típico en NestJS**: El patrón Adapter es el corazón de la capa de infraestructura. Cada repositorio Prisma y cada gateway hacia un servicio externo es un adapter que implementa un port del dominio.

---

## Bridge

**Propósito**: Separar abstracción de implementación para que evolucionen independientemente.

**Problema**: Extender una clase en 2+ dimensiones causa explosión combinatoria de subclases (Shape × Color = ShapeColor por cada combinación).

**Solución**: Usar composición en lugar de herencia. Extraer una dimensión en su propia jerarquía y referenciarla desde la original.

**Estructura**:

```
┌─────────────────┐          ┌──────────────────┐
│   Abstraction   │─────────▶│ Implementation   │
│                 │          │ (interface)       │
├─────────────────┤          ├──────────────────┤
│ impl: Impl      │          │ method()          │
│ feature()       │          └────────┬─────────┘
└────────┬────────┘                   │
         │                   ┌────────┴─────────┐
   RefinedAbstraction       ImplA             ImplB
```

**Cuándo usar**:

- Clase monolítica con múltiples variantes de funcionalidad
- Extender en dimensiones independientes (plataforma × feature)
- Cambiar implementación en runtime

**Pros**: Clases independientes de plataforma. Open/Closed. Single Responsibility.
**Contras**: Puede sobrecomplicar clases cohesivas.

**Relaciones**: Bridge se planifica desde el inicio; Adapter retrofitea. Abstract Factory puede encapsular relaciones Bridge. Director de Builder actúa como abstracción con builders como implementación.

---

## Composite

**Propósito**: Componer objetos en estructuras de árbol y trabajar con ellas como objetos individuales.

**Problema**: Necesitas representar jerarquías anidadas (productos en cajas en cajas mayores) sin conocer la profundidad. Iterar manualmente sobre estructuras anidadas crea acoplamiento fuerte.

**Solución**: Interfaz común para elementos simples (hojas) y compuestos (contenedores). Los contenedores delegan trabajo recursivamente a sus hijos.

**Estructura**:

```
┌──────────────┐
│  Component   │
│ (interface)  │
├──────────────┤
│ execute()    │
└──────┬───────┘
       │
  ┌────┴──────┐
  │           │
 Leaf      Composite
(work)    ┌──────────┐
          │ children │
          │ add()    │
          │ remove() │
          │ execute()│ ← delega a cada hijo
          └──────────┘
```

**Cuándo usar**:

- Representación de datos en estructura de árbol
- Clientes deben tratar hojas y contenedores uniformemente
- Filesystems, UI, pedidos con líneas, descuentos e impuestos

**Pros**: Trabajar con árboles complejos polimórficamente. Open/Closed.
**Contras**: Difícil proveer interfaz común para funcionalidades muy diferentes.

**Relaciones**: Builder construye árboles Composite. Chain of Responsibility pasa requests por la cadena de padres. Iterator recorre Composites. Visitor opera sobre todo el árbol. Flyweight comparte nodos hoja.

**Uso típico en NestJS**: Un pedido es un Composite natural — `Order` contiene `OrderLine`, cada línea contiene cargos (impuestos, descuentos).

---

## Decorator (Wrapper)

**Propósito**: Agregar comportamiento a objetos dinámicamente via wrapping, sin herencia.

**Problema**: Agregar capacidades combinables (SMS + Slack + Facebook a notificador) genera explosión de subclases por cada combinación posible.

**Solución**: Wrappers que implementan la misma interfaz del objeto wrapeado. Cada decorator ejecuta su lógica antes/después de delegar al objeto interno. Se pueden apilar múltiples decorators.

**Estructura**:

```
┌───────────────┐
│   Component   │
│  (interface)  │
└───────┬───────┘
        │
   ┌────┴───────────┐
   │                │
Concrete      BaseDecorator
Component     ┌─────────────┐
              │ wrappee     │
              │ execute() { │
              │  wrappee    │
              │  .execute() │
              │ }           │
              └──────┬──────┘
                     │
            ┌────────┴────────┐
         DecoratorA        DecoratorB
         (adds behavior    (adds behavior
          before/after)     before/after)
```

**Cuándo usar**:

- Asignar funcionalidad adicional en runtime sin romper código cliente
- Herencia es impráctica (clases `final`, explosión combinatoria)
- Estructurar lógica de negocio en capas opcionales

**Pros**: Extender sin subclase. Composición dinámica. Single Responsibility.
**Contras**: Difícil remover decorators específicos del stack. Comportamiento depende del orden. Código de configuración puede ser feo.

**Relaciones**: Adapter cambia interfaz; Decorator la mantiene/extiende con composición recursiva. Proxy controla lifecycle del servicio; Decorator es controlado por el cliente. Chain of Responsibility: estructura similar pero handlers pueden cortar el flujo; Decorators no.

**Uso típico en NestJS**: Los Guards (`JwtAuthGuard → TenantContextGuard → PermissionsGuard`) son funcionalmente un chain de decorators sobre el request handling.

---

## Facade

**Propósito**: Interfaz simplificada para un subsistema complejo.

**Problema**: Trabajar con librerías/frameworks requiere inicializar muchos objetos, gestionar dependencias y ejecutar métodos en orden correcto. La lógica de negocio se acopla a detalles de implementación.

**Solución**: Una clase Facade expone solo las funciones que el cliente necesita, ocultando la complejidad del subsistema detrás. Facades adicionales opcionales evitan que una sola se vuelva un god object.

**Estructura**:

```
┌────────┐     ┌──────────┐     ┌──────────────────┐
│ Client │────▶│  Facade  │────▶│  Subsystem       │
│        │     │          │     │  ┌──┐ ┌──┐ ┌──┐  │
│        │     │ simple   │     │  │A │ │B │ │C │  │
│        │     │ methods  │     │  └──┘ └──┘ └──┘  │
└────────┘     └──────────┘     └──────────────────┘
```

**Cuándo usar**:

- Necesitas interfaz limitada pero directa a un subsistema complejo
- Estructurar subsistemas en capas con facades por nivel

**Pros**: Aislar código de la complejidad del subsistema.
**Contras**: Riesgo de convertirse en god object acoplado a todo.

**Relaciones**: Adapter wrappea un objeto; Facade wrappea un subsistema completo. Abstract Factory puede ser alternativa a Facade. Mediator coordina comunicación bidireccional; Facade es unidireccional. Facade suele ser Singleton.

**Uso típico en NestJS**: Los Application Services (Command/Query Handlers) actúan como facades sobre la lógica de dominio, exponiendo operaciones simples al controller.

---

## Flyweight

**Propósito**: Compartir estado intrínseco (inmutable) entre muchos objetos para ahorrar RAM.

**Problema**: Miles de objetos similares (partículas, caracteres, filas de tabla) consumen RAM excesiva al duplicar datos idénticos (sprite, fuente, formato).

**Solución**: Separar estado en intrínseco (compartible, inmutable) y extrínseco (contextual, por instancia). Los flyweights almacenan solo lo intrínseco. Una factory gestiona flyweights existentes y devuelve instancias compartidas.

**Estructura**:

```
┌────────────┐      ┌──────────────┐
│  Context   │─────▶│  Flyweight   │
│ (extrinsic │      │ (intrinsic   │
│  state)    │      │  state only) │
└────────────┘      └──────────────┘
                           ▲
                    ┌──────┴──────┐
                    │   Factory   │
                    │ cache: Map  │
                    │ get(key)    │
                    └─────────────┘
```

**Cuándo usar**:

- Solo cuando hay un problema real de RAM por cantidad masiva de objetos similares
- Los objetos contienen estado duplicado extraíble

**Pros**: Ahorra mucha RAM con muchos objetos similares.
**Contras**: Trade-off RAM ↔ CPU (recalcular contexto). Código más complejo.

**Relaciones**: Nodos hoja de Composite pueden ser Flyweights. Contrasta con Facade (un objeto grande vs muchos pequeños). Difiere de Singleton (un mutable vs muchos inmutables).

---

## Proxy

**Propósito**: Sustituto que controla acceso al objeto real, ejecutando lógica antes/después.

**Problema**: Objetos pesados que consumen recursos se necesitan infrecuentemente. Lazy init distribuido por todo el código cliente genera duplicación. No puedes modificar la clase del servicio (3rd party).

**Solución**: Proxy implementa la misma interfaz que el servicio real. Intercepta requests para agregar lazy init, caching, logging, access control, etc.

**Estructura**:

```
┌──────────────────┐
│ Service Interface │
└────────┬─────────┘
         │
    ┌────┴─────┐
    │          │
 Service    Proxy
 (real)   ┌───────────┐
          │ service   │
          │ check()   │
          │ log()     │
          │ delegate()│
          └───────────┘
```

**Tipos de proxy**:

- **Virtual**: Lazy initialization (crear objeto real solo cuando se necesita)
- **Protection**: Access control (verificar permisos)
- **Remote**: Servicio en otro proceso/servidor
- **Logging**: Registrar historial de requests
- **Caching**: Almacenar y reutilizar resultados
- **Smart Reference**: Contar referencias y liberar objeto cuando no se usa

**Pros**: Controlar servicio sin que el cliente lo sepa. Gestionar lifecycle. Open/Closed.
**Contras**: Complejidad. Posible latencia en respuesta.

**Relaciones**: Adapter cambia interfaz; Proxy la mantiene; Decorator la extiende. Facade maneja subsistema completo; Proxy comparte interfaz del servicio (intercambiable). Decorator: composición controlada por cliente; Proxy: lifecycle controlado por el proxy.
