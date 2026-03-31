# Creational Patterns — Detailed Reference

## Factory Method

**Propósito**: Interfaz para crear objetos en una superclase; las subclases deciden qué tipo instanciar.

**Problema**: Acoplamiento directo entre código cliente y clases concretas. Agregar nuevos tipos requiere modificar código existente con condicionales por todas partes.

**Solución**: Delegar la creación a un método factory que las subclases pueden sobrescribir. Todos los productos implementan una interfaz común.

**Estructura**:

```
┌──────────────┐       ┌──────────────┐
│   Creator    │       │   Product    │
│ (abstract)   │       │ (interface)  │
├──────────────┤       └──────┬───────┘
│ factoryMethod│               │
│ someLogic()  │       ┌───────┴───────┐
└──────┬───────┘       │               │
       │          ConcreteA       ConcreteB
  ┌────┴────┐
  │         │
CreatorA  CreatorB
(returns  (returns
 A)        B)
```

**Cuándo usar**:

- Tipo de objeto desconocido hasta runtime
- Extensión de frameworks/libraries (que otros sobrescriban el factory)
- Reutilización/pooling de objetos existentes
- Reemplazar condicionales largos de selección de tipo

**Pros**: Desacopla creator de productos concretos. Open/Closed. Single Responsibility.
**Contras**: Aumenta jerarquía de clases.

**Relaciones**: Evoluciona hacia Abstract Factory o Builder. Factory Method puede ser un paso dentro de Template Method.

---

## Abstract Factory

**Propósito**: Producir familias de objetos relacionados sin especificar clases concretas.

**Problema**: Necesitas crear objetos que deben ser compatibles entre sí (ej: Silla+Mesa+Sofá del mismo estilo). Mezclar familias causa errores.

**Solución**: Interfaz de factory con métodos para cada tipo de producto. Cada factory concreta produce una sola variante/familia.

**Estructura**:

```
┌─────────────────────┐
│  AbstractFactory     │
├─────────────────────┤
│ createChair()        │
│ createTable()        │
└─────────┬───────────┘
          │
  ┌───────┴────────┐
  │                │
ModernFactory   VictorianFactory
(creates         (creates
 ModernChair,     VictorianChair,
 ModernTable)     VictorianTable)
```

**Cuándo usar**:

- Código debe trabajar con familias de productos sin depender de clases concretas
- Múltiples familias con variantes futuras inciertas
- Cuando tienes demasiados Factory Methods obscureciendo la responsabilidad de la clase

**Pros**: Productos de una factory son compatibles entre sí. Desacoplamiento. Open/Closed.
**Contras**: Complejidad alta por muchas interfaces y clases.

**Relaciones**: Muchos diseños empiezan con Factory Method y evolucionan a Abstract Factory. Los métodos de AF suelen implementarse como Factory Methods internamente. Puede combinarse con Bridge, Builder, Prototype o Singleton.

---

## Builder

**Propósito**: Construir objetos complejos paso a paso. Mismo código de construcción, diferentes representaciones.

**Problema**: Constructor con muchos parámetros (telescoping constructor). Subclases para cada combinación de configuración explotan exponencialmente.

**Solución**: Extraer la lógica de construcción en objetos builder independientes. Pasos de construcción (`buildWalls`, `buildDoor`) se invocan selectivamente. Un Director opcional encapsula secuencias de construcción reutilizables.

**Estructura**:

```
┌──────────┐     ┌────────────────┐
│ Director │────▶│ Builder        │
└──────────┘     │ (interface)    │
                 ├────────────────┤
                 │ buildStepA()   │
                 │ buildStepB()   │
                 │ getResult()    │
                 └────────┬───────┘
                          │
                 ┌────────┴───────┐
                 │                │
            ConcreteBuilder1  ConcreteBuilder2
            (→ ProductA)      (→ ProductB)
```

**Cuándo usar**:

- Evitar constructor telescópico (muchos params opcionales)
- Mismos pasos de construcción, diferentes representaciones
- Construir árboles Composite u objetos complejos recursivamente

**Pros**: Construcción incremental. Reutilizar código entre representaciones. Single Responsibility.
**Contras**: Complejidad adicional por nuevas clases.

**Relaciones**: Builder construye paso a paso; Abstract Factory retorna producto inmediatamente. Builder + Composite para construir árboles. Director actúa como abstracción en Bridge.

---

## Prototype

**Propósito**: Clonar objetos sin depender de su clase concreta.

**Problema**: Copiar objetos externamente es problemático: campos privados inaccesibles, dependencia de clase concreta, a veces solo conoces la interfaz.

**Solución**: Cada objeto implementa su propio método `clone()`. El objeto crea una nueva instancia copiando todos los campos, incluidos privados. Un Prototype Registry opcional almacena prototipos prefabricados.

**Estructura**:

```
┌─────────────────┐
│ Prototype        │
│ (interface)      │
├─────────────────┤
│ clone(): Self    │
└────────┬────────┘
         │
    ┌────┴─────┐
    │          │
ConcreteA   ConcreteB
(copies      (copies
 itself)      itself)

Optional: Registry { map<string, Prototype> }
```

**Cuándo usar**:

- Código no debe depender de clases concretas al copiar
- Reducir subclases que solo difieren en inicialización (usar prototipos preconfigurados)

**Pros**: Clonar sin acoplamiento. Evitar código de inicialización repetitivo. Alternativa a herencia.
**Contras**: Clonar objetos con referencias circulares es complejo.

**Relaciones**: Alternativa a Factory Method. Útil para copiar estados de Command (historial). Composite + Decorator se benefician de Prototype para clonar estructuras complejas.

---

## Singleton

**Propósito**: Garantizar que una clase tenga una sola instancia con punto de acceso global.

**Problema**: Controlar instanciación de recursos compartidos (DB, archivos). Variables globales son vulnerables a sobreescritura.

**Solución**: Constructor privado + método estático `getInstance()` con lazy initialization y caché.

**Estructura**:

```
┌──────────────────────┐
│ Singleton             │
├──────────────────────┤
│ -instance: Singleton  │
│ -constructor()        │
├──────────────────────┤
│ +getInstance()        │
│  if !instance:        │
│    instance = new()   │
│  return instance      │
└──────────────────────┘
```

**Cuándo usar**:

- Exactamente una instancia accesible globalmente
- Control más estricto que variables globales
- Recursos compartidos: connection pools, config, loggers

**Pros**: Instancia única garantizada. Acceso global controlado. Lazy initialization.
**Contras**: Viola Single Responsibility (2 problemas). Dificulta testing (mocking de estáticos). Requiere manejo de concurrencia en multithreading. Puede enmascarar mal diseño.

**Relaciones**: Facade puede ser Singleton. Difiere de Flyweight (un Singleton mutable vs múltiples Flyweights inmutables). Abstract Factory, Builder y Prototype pueden implementarse como Singleton.

**Nota en NestJS**: Los providers de NestJS ya son singletons por defecto (scope `DEFAULT`). No necesitas implementar el patrón manualmente — el contenedor DI lo maneja.
