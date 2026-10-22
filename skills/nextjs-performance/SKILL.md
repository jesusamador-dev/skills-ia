---
name: nextjs-performance
description: Diagnosticar y optimizar rendimiento de front en Next.js App Router y React — waterfalls de datos en RSC, navegación y prefetch, bundle por ruta, carga diferida de drawers y SDKs, re-renders, polling y respuesta inmediata en la UI. Aplicar automáticamente ante pantallas lentas, cambios de carga de datos, dependencias nuevas o componentes con listas grandes.
---

# Next.js Performance

Criterios de rendimiento de front para Next.js (App Router, RSC) + React 19. Cada regla viene de un
problema medido; aplica la que corresponda al síntoma, no todas por defecto.

La API de Next cambia entre versiones (prefetch, `staleTimes`, caché): contrasta con la doc de la
versión instalada (`node_modules/next/dist/docs/` o la oficial) antes de tocar configuración.

## When to Use

- Una pantalla tarda en aparecer, un clic tarda en responder o la navegación "no hace nada"
- Añadir una dependencia o SDK de terceros (pagos, push, analítica, gráficas, validación)
- Escribir un `page.tsx`/`layout.tsx` con varias lecturas, o un guard de acceso
- Añadir polling, listas grandes, grillas o formularios con muchas filas
- Revisar un PR que toca carga de datos, `next.config`, middleware/proxy o drawers

## Medir primero

1. **Red**: waterfall en DevTools de la navegación (no solo la carga inicial). Cuenta viajes
   secuenciales al backend y peticiones `_rsc` de prefetch.
2. **Bundle**: JS comprimido por ruta (salida del build / analizador). Busca SDKs que no se usan en
   el primer render.
3. **Render**: React Profiler al teclear/hacer clic: ¿qué se repinta que no cambió?
4. Registra antes/después (ms, KB, número de peticiones) en el commit.

## Reglas principales

1. **Ninguna espera que no sea de esta pantalla.** Lecturas independientes en paralelo
   (`Promise.all`/`allSettled`); los datos de la página arrancan a la vez que el guard de acceso.
2. **Una petición por dato y request**: `React.cache` para sesión, perfil y contexto que piden
   layout y página en el mismo render.
3. **Nada de red en el middleware/proxy si se puede verificar en local** (JWT con firma asimétrica);
   saltarlo del todo en rutas públicas sin cookie.
4. **Páginas públicas estáticas**: los parámetros de query los lee el cliente; el shell se sirve
   desde CDN.
5. **Prefetch con criterio**: solo los enlaces de alto tráfico; `loading.tsx` en rutas dinámicas que
   sí deben prefetchearse; `staleTimes.dynamic` > 0 para volver a pestañas recientes al instante.
6. **El código que no se ve no se descarga**: drawers y diálogos se cargan al abrirse (y se
   precargan en ocio); SDKs de terceros se importan en la acción que los usa; scripts de
   analítica/feedback arrancan en `requestIdleCallback`.
7. **Respuesta inmediata**: `useOptimistic` para la celda/fila afectada, transición que atenúa la
   lista mientras llega el servidor, drawer de detalle abierto con lo que ya tiene la fila.
8. **No repintar lo que no cambió**: estado en el componente más bajo que lo necesita, filas
   memoizadas con handlers estables por id, índices `Map` en vez de `.find()` por fila.
9. **Polling responsable**: solo con la pestaña visible, sin reiniciarse por cada dato nuevo, con
   backoff y comparando antes de `setState`; un cambio ajeno se pide por API, no con
   `router.refresh()` de toda la página.

## Deep Dive (References)

| Topic | File |
| --- | --- |
| RSC, guards, `React.cache`, middleware, estáticas, Suspense por bloque, prefetch, `staleTimes`, refresh | `references/server-and-navigation.md` |
| Bundle: `lazyOnOpen` para drawers, `next/dynamic`, SDKs bajo demanda, imports que inflan, fuentes, imágenes | `references/client-bundle.md` |
| Render e interacción: memo, estado colocado, optimista, transiciones, polling, listeners, animación | `references/client-rendering.md` |

## Anti-patterns

- `await` encadenados de lecturas que no dependen entre sí (incluido `for…of await` sobre una lista)
- Prefetch automático de todos los enlaces del sidebar: se re-paga en cada navegación y `refresh()`
- `router.refresh()` después de un `router.replace()` que ya re-renderiza
- Un SDK de pagos/push/auth importado en el módulo de una pantalla que solo lo usa al pulsar un botón
- Hoja de estilos de fuente de terceros render-blocking en el `<head>`
- Estado de un formulario largo en el contenedor de la pantalla: cada tecla repinta todo
- Optimizar sin medir, o `useMemo` en todo como reflejo
