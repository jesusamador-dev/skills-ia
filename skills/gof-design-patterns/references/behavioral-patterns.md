# Behavioral Patterns — Detailed Reference

## Chain of Responsibility

**Propósito**: Pasar requests por una cadena de handlers; cada uno decide si procesa o delega al siguiente.

**Problema**: Validaciones secuenciales acumuladas se vuelven complejas e interdependientes. Reutilizar checks parciales requiere duplicar código.

**Solución**: Transformar comportamientos en handlers autónomos encadenados. Cada handler tiene referencia al siguiente y decide si procesar o pasar.

**Estructura**:

```
┌──────────┐    ┌──────────┐    ┌──────────┐
│ Handler  │───▶│ Handler  │───▶│ Handler  │
│    A     │    │    B     │    │    C     │
│ process? │    │ process? │    │ process? │
│ or next  │    │ or next  │    │ or stop  │
└──────────┘    └──────────┘    └──────────┘
```

**Cuándo usar**:

- Tipos de request y secuencia desconocidos
- Múltiples handlers en orden específico
- Cadena modificable en runtime

**Pros**: Control del orden de procesamiento. Desacoplamiento. Open/Closed.
**Contras**: Algunos requests pueden quedar sin procesar.

**Relaciones**: CoR + Composite: hojas pasan requests por cadena de padres. CoR vs Decorator: similar estructura pero CoR puede cortar el flujo.

**Uso típico en NestJS**: Los Guards son una Chain of Responsibility — `JwtAuthGuard → TenantContextGuard → PermissionsGuard`. Si uno falla, corta la cadena.

---

## Command

**Propósito**: Encapsular una solicitud como objeto independiente con toda la información necesaria.

**Problema**: Componentes UI (botones, menús) que disparan operaciones diversas generan explosión de subclases. Misma operación accesible desde múltiples UI duplica código.

**Solución**: Extraer detalles del request en clases command con interfaz común. Los invokers almacenan y ejecutan commands sin conocer la lógica. Los commands delegan al receiver (lógica de negocio).

**Estructura**:

```
┌──────────┐    ┌───────────┐    ┌──────────┐
│ Invoker  │───▶│  Command  │───▶│ Receiver │
│ (button, │    │ (interface)│    │ (business│
│  menu)   │    │ execute() │    │  logic)  │
└──────────┘    └─────┬─────┘    └──────────┘
                      │
              ┌───────┴───────┐
           ConcreteCmd A   ConcreteCmd B
           (params +       (params +
            receiver ref)   receiver ref)
```

**Cuándo usar**:

- Parametrizar objetos con operaciones
- Encolar, programar o ejecutar remotamente operaciones (serializar commands)
- Implementar undo/redo (commands guardan estado previo)

**Pros**: Single Responsibility. Open/Closed. Undo/redo. Ejecución diferida. Composición de commands simples en complejos.
**Contras**: Capa adicional entre emisores y receptores.

**Relaciones**: Prototype para copias en historial. Strategy: similar superficie pero Command encapsula operación completa (qué + datos); Strategy encapsula algoritmo (cómo). Memento + Command para undo.

**Uso típico en NestJS**: CQRS usa Command pattern nativamente. `CreateOrderCommand` encapsula datos + `CreateOrderHandler` ejecuta la lógica. El `CommandBus` es el invoker.

---

## Iterator

**Propósito**: Recorrer elementos de una colección sin exponer su representación interna.

**Problema**: Colecciones varían en estructura interna (listas, árboles, grafos). El cliente necesita múltiples formas de recorrido sin acoplarse a la estructura.

**Solución**: Extraer lógica de recorrido en objetos iterator independientes. Cada iterator encapsula un algoritmo de traversal y mantiene estado propio. Múltiples iterators pueden recorrer la misma colección simultáneamente.

**Estructura**:

```
┌──────────────┐         ┌──────────────┐
│  Collection  │────────▶│   Iterator   │
│ (interface)  │         │ (interface)  │
├──────────────┤         ├──────────────┤
│ createIter() │         │ getNext()    │
└──────────────┘         │ hasMore()    │
                         └──────────────┘
```

**Cuándo usar**:

- Ocultar estructura interna compleja de colecciones
- Reducir duplicación de código de traversal
- Código genérico para múltiples estructuras de datos

**Pros**: Single Responsibility. Open/Closed. Iteración paralela con estado independiente.
**Contras**: Over-engineering para colecciones simples. Puede ser menos eficiente que traversal directo.

**Relaciones**: Composite + Iterator para recorrer árboles. Factory Method para crear iterators polimórficos. Memento + Iterator para capturar/resumir estado de iteración.

---

## Mediator

**Propósito**: Reducir dependencias caóticas entre objetos centralizando comunicación en un mediador.

**Problema**: Componentes con comunicación directa crean acoplamiento fuerte. Modificar uno afecta a muchos. Reutilización imposible.

**Solución**: Componentes notifican al mediador sobre eventos. El mediador decide qué componentes deben responder. Los componentes se convierten en cajas negras entre sí.

**Estructura**:

```
┌─────────┐     ┌─────────┐
│ Comp A  │──┐  │ Comp C  │
└─────────┘  │  └────┬────┘
             │       │
          ┌──┴───────┴──┐
          │   Mediator  │
          └──┬───────┬──┘
             │       │
┌─────────┐  │  ┌────┴────┐
│ Comp B  │──┘  │ Comp D  │
└─────────┘     └─────────┘
```

**Cuándo usar**:

- Clases fuertemente acopladas que necesitan independencia
- Componentes no reutilizables por exceso de dependencias
- Demasiadas subclases para manejar comportamiento contextual

**Pros**: Single Responsibility. Open/Closed. Reduce acoplamiento. Mejora reutilización.
**Contras**: El mediador puede evolucionar a God Object.

**Relaciones**: Facade simplifica interfaz (unidireccional). Mediator coordina comunicación (bidireccional). Observer permite pub/sub dinámico; Mediator centraliza control.

**Uso típico en NestJS**: El `CommandBus` y `QueryBus` de NestJS CQRS actúan como mediators — los controllers envían commands/queries sin conocer los handlers.

---

## Memento (Snapshot)

**Propósito**: Capturar y restaurar estado previo de un objeto sin violar encapsulación.

**Problema**: Implementar undo requiere copiar estado privado. Acceder a campos privados externamente viola encapsulación. Exponer estado crea fragilidad ante refactoring.

**Solución**: El propio objeto (originator) crea snapshots de su estado en objetos Memento inmutables. Un Caretaker gestiona los mementos (historial) con acceso limitado solo a metadatos.

**Estructura**:

```
┌────────────┐    ┌──────────┐    ┌───────────┐
│ Caretaker  │───▶│ Memento  │◀───│Originator │
│ (history   │    │ (frozen  │    │ (creates  │
│  stack)    │    │  state)  │    │  snapshots│
└────────────┘    └──────────┘    └───────────┘
```

**Cuándo usar**:

- Crear snapshots para restaurar estado previo (undo)
- Acceso directo a campos/getters violaría encapsulación
- Transacciones con rollback

**Pros**: Snapshots sin violar encapsulación. Caretaker mantiene historial separado.
**Contras**: Alto consumo de RAM con mementos frecuentes. Caretaker debe trackear lifecycle del originator.

**Relaciones**: Command + Memento para undo (command guarda memento antes de ejecutar). Iterator + Memento para capturar estado de iteración. Prototype es alternativa más simple para objetos sin recursos externos.

---

## Observer (Event-Subscriber, Pub/Sub)

**Propósito**: Mecanismo de suscripción para notificar a múltiples objetos sobre cambios de estado.

**Problema**: Objeto A cambia de estado → objetos B, C, D necesitan reaccionar. Pero la cantidad y tipos de dependientes son desconocidos o dinámicos. Polling es ineficiente; notificar a todos es spam.

**Solución**: El notifier (subject) mantiene lista de suscriptores y los notifica cuando su estado cambia. Los suscriptores implementan interfaz común de notificación. Suscripción/desuscripción en runtime.

**Estructura**:

```
┌────────────────┐        ┌──────────────┐
│   Publisher    │        │  Subscriber  │
├────────────────┤        │ (interface)  │
│ subscribers[]  │        ├──────────────┤
│ subscribe()    │───────▶│ update()     │
│ unsubscribe()  │        └──────┬───────┘
│ notify()       │               │
└────────────────┘        ┌──────┴───────┐
                       SubA           SubB
```

**Cuándo usar**:

- Cambios en un objeto deben actualizar otros objetos desconocidos/dinámicos
- Suscripciones temporales o condicionales

**Pros**: Open/Closed. Relaciones establecidas en runtime.
**Contras**: Suscriptores notificados en orden aleatorio.

**Relaciones**: CoR, Command, Observer: diferentes formas de conectar senders/receivers. Mediator puede implementarse usando Observer internamente.

**Uso típico en NestJS**: Los Domain Events usan Observer — el `EventBus` (o un registro de handlers) mantiene handlers suscritos a tipos de evento. Cuando se publica un evento, todos los handlers suscritos se ejecutan.

---

## State

**Propósito**: Cambiar comportamiento de un objeto según su estado interno, simulando cambio de clase.

**Problema**: Código con condicionales extensos (if/switch) para manejar estados diferentes. Agregar estados multiplica condicionales en múltiples métodos.

**Solución**: Extraer comportamiento por estado en clases separadas con interfaz común. El contexto delega al objeto de estado activo. Los estados pueden iniciar transiciones reemplazando el estado activo.

**Estructura**:

```
┌─────────────┐         ┌──────────────┐
│   Context   │────────▶│    State     │
├─────────────┤         │ (interface)  │
│ state       │         ├──────────────┤
│ setState()  │         │ handle()     │
│ request() { │         └──────┬───────┘
│  state      │                │
│  .handle()  │         ┌──────┴──────┐
│ }           │      StateA        StateB
└─────────────┘      (transitions   (transitions
                      to B)          to A)
```

**Cuándo usar**:

- Objeto se comporta diferente según estado, con muchos estados y cambios frecuentes
- Condicionales masivos controlando comportamiento por estado
- Duplicación significativa entre estados similares

**Pros**: Single Responsibility (código por estado separado). Open/Closed (nuevos estados sin modificar existentes). Elimina condicionales de máquina de estados.
**Contras**: Over-engineering si hay pocos estados o cambios infrecuentes.

**Relaciones**: Strategy: similar estructura pero estados se conocen entre sí y controlan transiciones; strategies son independientes. Bridge/Adapter: misma estructura composicional, diferentes problemas.

**Uso típico en NestJS**: `Order` tiene estados implícitos (pending → paid → shipped/cancelled). Candidato natural para State pattern si la complejidad crece.

---

## Strategy

**Propósito**: Familia de algoritmos intercambiables en clases separadas.

**Problema**: Clase navigator con múltiples algoritmos de ruta (carro, peatón, transporte público). Cada adición infla la clase, dificulta mantenimiento y crea conflictos de equipo.

**Solución**: Extraer algoritmos en clases strategy con interfaz común. El contexto mantiene referencia a una strategy y delega. El cliente selecciona la strategy en runtime.

**Estructura**:

```
┌─────────────┐         ┌──────────────┐
│   Context   │────────▶│   Strategy   │
├─────────────┤         │ (interface)  │
│ strategy    │         ├──────────────┤
│ setStrategy │         │ execute()    │
│ doWork() {  │         └──────┬───────┘
│  strategy   │                │
│  .execute() │         ┌──────┴──────┐
│ }           │     StrategyA     StrategyB
└─────────────┘
```

**Cuándo usar**:

- Múltiples variantes de algoritmo intercambiables en runtime
- Muchas clases similares que solo difieren en comportamiento
- Aislar lógica de negocio de detalles de implementación
- Condicional largo seleccionando variante de algoritmo

**Pros**: Swap en runtime. Aislamiento de implementación. Composición reemplaza herencia. Open/Closed.
**Contras**: Over-engineering si hay pocos algoritmos estables. Cliente debe conocer las diferencias. Lenguajes funcionales reducen la necesidad.

**Relaciones**: Bridge/State/Adapter: estructuras similares, problemas diferentes. Command: convierte operación en objeto; Strategy: intercambia algoritmos. Decorator: cambia exterior; Strategy: cambia interior. Template Method: herencia estática; Strategy: composición dinámica.

**Uso típico en NestJS**: Strategy para variantes de un mismo proceso — `PaymentStrategy` con implementaciones por método (tarjeta, transferencia, wallet). Cada strategy sabe construir su payload específico.

---

## Template Method

**Propósito**: Definir esqueleto de algoritmo en la superclase; subclases sobrescriben pasos específicos.

**Problema**: Múltiples clases con algoritmos casi idénticos con variaciones mínimas. Código duplicado, mantenimiento difícil.

**Solución**: Descomponer algoritmo en pasos discretos como métodos. El template method en la clase base define la secuencia. Tres tipos de pasos: abstract (obligatorio), optional (default sobrescribible), hooks (puntos de extensión vacíos).

**Estructura**:

```
┌─────────────────────┐
│   AbstractClass      │
├─────────────────────┤
│ templateMethod() {   │
│   step1()            │
│   step2()  ← abstract│
│   step3()  ← hook    │
│ }                    │
└──────────┬──────────┘
           │
    ┌──────┴──────┐
 ConcreteA      ConcreteB
 (implements    (implements
  step2,         step2,
  overrides      ignores
  step3)         step3)
```

**Cuándo usar**:

- Clientes solo deben extender pasos particulares, no el algoritmo completo
- Múltiples clases comparten algoritmo con diferencias mínimas
- Eliminar duplicación consolidando en superclase

**Pros**: Clientes sobrescriben solo partes. Código duplicado consolidado. Reutilización.
**Contras**: Esqueleto rígido puede limitar clientes. Riesgo de violar Liskov si se suprimen pasos. Más pasos = más difícil de mantener.

**Relaciones**: Factory Method es una especialización de Template Method (puede ser un step). Template Method usa herencia (estático); Strategy usa composición (dinámico).

---

## Visitor

**Propósito**: Separar algoritmos de los objetos sobre los que operan. Agregar operaciones sin modificar clases.

**Problema**: Necesitas agregar operaciones a una estructura de objetos compleja (grafo, árbol) pero no puedes modificar las clases existentes (producción, 3rd party). Las operaciones no pertenecen lógicamente a esas clases.

**Solución**: Crear clases visitor separadas con un método por cada tipo de elemento. Los elementos implementan `accept(visitor)` que invoca `visitor.visitTipoEspecífico(this)` — Double Dispatch para selección correcta de método en runtime.

**Estructura**:

```
┌──────────────┐         ┌──────────────┐
│   Element    │         │   Visitor    │
│ (interface)  │         │ (interface)  │
├──────────────┤         ├──────────────┤
│ accept(v)    │         │ visitA(A)    │
└──────┬───────┘         │ visitB(B)    │
       │                 └──────┬───────┘
  ┌────┴────┐                   │
  │         │            ┌──────┴──────┐
ElemA    ElemB       VisitorX     VisitorY
accept(v){           (export)     (serialize)
 v.visitA(this)
}
```

**Cuándo usar**:

- Operaciones sobre todos los elementos de estructura compleja (árboles, grafos)
- Extraer lógica auxiliar de clases principales
- Comportamientos que solo aplican a clases específicas de una jerarquía

**Pros**: Open/Closed (nuevo comportamiento sin modificar clases). Single Responsibility. Visitors acumulan estado al recorrer.
**Contras**: Actualizar todos los visitors al agregar/cambiar elementos. Visitors pueden carecer de acceso a miembros privados.

**Relaciones**: Command: Visitor es variante más potente (opera sobre diferentes tipos). Composite: Visitor recorre árboles Composite. Iterator + Visitor: recorrer y operar sobre elementos heterogéneos.
