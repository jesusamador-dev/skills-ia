---
name: gof-design-patterns
description: Los 22 patrones de diseño GoF (creacionales, estructurales, de comportamiento) con propósito, problema, solución, estructura, cuándo usar, pros/contras y relaciones entre patrones. Usar cuando se diseñe arquitectura, se refactorice código o se necesite elegir el patrón correcto para un problema.
---

# Design Patterns — Senior Reference

Referencia completa de los 22 patrones de diseño GoF. Basado en refactoring.guru.

## When to Use

- Diseñando nueva arquitectura o módulos
- Refactorizando código con code smells (condicionales largos, herencia explosiva, acoplamiento fuerte)
- Eligiendo entre patrones similares (Strategy vs State, Adapter vs Proxy, etc.)
- Code review: validando que se usó el patrón correcto

## Quick Reference

### Creacionales — Mecanismos de creación de objetos

| Pattern              | One-liner                                             | Cuándo elegirlo                                      |
| -------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| **Factory Method**   | Interfaz de creación, subclases deciden el tipo       | Tipo de objeto desconocido hasta runtime             |
| **Abstract Factory** | Familias de objetos relacionados sin clases concretas | Múltiples familias de productos compatibles entre sí |
| **Builder**          | Construcción paso a paso de objetos complejos         | Constructor con muchos parámetros opcionales         |
| **Prototype**        | Clonar objetos sin depender de su clase               | Objetos costosos de crear, configs prefabricadas     |
| **Singleton**        | Una sola instancia con acceso global                  | Recurso compartido (DB pool, config, logger)         |

### Estructurales — Composición de objetos y clases

| Pattern       | One-liner                                              | Cuándo elegirlo                                 |
| ------------- | ------------------------------------------------------ | ----------------------------------------------- |
| **Adapter**   | Interfaz incompatible → compatible                     | Integrar librería/API con interfaz diferente    |
| **Bridge**    | Separar abstracción de implementación                  | Extender en 2+ dimensiones independientes       |
| **Composite** | Tratar objetos individuales y compuestos uniformemente | Estructuras de árbol (UI, filesystem, pedidos con líneas) |
| **Decorator** | Agregar comportamiento dinámicamente vía wrapping      | Extensión sin herencia, capas opcionales        |
| **Facade**    | Interfaz simple para subsistema complejo               | Simplificar API de librería/framework           |
| **Flyweight** | Compartir estado intrínseco entre muchos objetos       | Miles de objetos similares consumiendo RAM      |
| **Proxy**     | Sustituto que controla acceso al objeto real           | Lazy loading, caching, logging, access control  |

### Comportamiento — Comunicación entre objetos

| Pattern                     | One-liner                                            | Cuándo elegirlo                                  |
| --------------------------- | ---------------------------------------------------- | ------------------------------------------------ |
| **Chain of Responsibility** | Cadena de handlers, cada uno decide si procesa       | Validaciones secuenciales, middleware, pipelines |
| **Command**                 | Encapsular solicitud como objeto                     | Undo/redo, colas, operaciones diferidas          |
| **Iterator**                | Recorrer colección sin exponer estructura interna    | Múltiples traversals, colecciones complejas      |
| **Mediator**                | Centralizar comunicación entre componentes           | Componentes con muchas dependencias mutuas       |
| **Memento**                 | Capturar y restaurar estado sin violar encapsulación | Undo, snapshots, rollback de transacciones       |
| **Observer**                | Notificar a múltiples objetos sobre cambios          | Event systems, pub/sub, reactive updates         |
| **State**                   | Comportamiento cambia según estado interno           | Máquinas de estado, workflows, status de entidad |
| **Strategy**                | Familia de algoritmos intercambiables                | Múltiples variantes de un algoritmo              |
| **Template Method**         | Esqueleto de algoritmo en base, pasos en subclases   | Algoritmos similares con variaciones puntuales   |
| **Visitor**                 | Agregar operaciones sin modificar clases             | Operaciones sobre estructuras heterogéneas       |

## Decision Guide — Patrones que se confunden

| Confusión                              | Diferencia clave                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Strategy vs State**                  | Strategy: algoritmos independientes, cliente elige. State: estados se conocen entre sí y controlan transiciones    |
| **Adapter vs Proxy vs Decorator**      | Adapter: cambia interfaz. Proxy: misma interfaz, controla acceso. Decorator: misma interfaz, agrega comportamiento |
| **Facade vs Mediator**                 | Facade: simplifica interfaz (unidireccional). Mediator: coordina comunicación (bidireccional)                      |
| **Factory Method vs Abstract Factory** | FM: un producto, subclases deciden. AF: familias de productos relacionados                                         |
| **Command vs Strategy**                | Command: encapsula operación completa (qué + datos). Strategy: encapsula algoritmo (cómo)                          |
| **Composite vs Decorator**             | Composite: agrega resultados de hijos. Decorator: agrega comportamiento a un solo hijo                             |
| **Observer vs Mediator**               | Observer: pub/sub dinámico. Mediator: coordinador centralizado con conocimiento de componentes                     |

## References

| File                                | Content                                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `references/creational-patterns.md` | Factory Method, Abstract Factory, Builder, Prototype, Singleton — detalle completo                                                    |
| `references/structural-patterns.md` | Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy — detalle completo                                                    |
| `references/behavioral-patterns.md` | Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor — detalle completo |
