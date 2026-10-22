# Servidor y navegación

## Lecturas en paralelo

```ts
// Mal: 3 viajes secuenciales que solo dependen de tenantId
const categories = await getCategories(tenantId);
const locations = await getLocations(tenantId);
const events = await getEvents(tenantId);

// Bien: un viaje
const [categories, locations, events] = await Promise.allSettled([
  getCategories(tenantId), getLocations(tenantId), getEvents(tenantId),
]);
```

- `allSettled` cuando una lectura secundaria puede degradar a `null` sin tumbar la página.
- Búsqueda "pruebo en cada contenedor hasta encontrarlo": `Promise.any` en vez de `for…of await`.
- Listas que requieren N lecturas por ítem: concurrencia acotada (p. ej. 8 en vuelo), no secuencial.

## Datos y guard a la vez

El guard de acceso (sesión, rol, permisos, plan) no debe retrasar las lecturas de la página.
Arranca las promesas antes de esperar el guard y adjúntales un `catch` para que un guard fallido no
deje rechazos sin manejar:

```ts
function startBeforeGuard<T>(start: () => Promise<T>): Promise<T> {
  const promise = start();
  promise.catch(() => {}); // si el guard falla nadie la espera; evita unhandledRejection
  return promise;
}

const dataPromise = startBeforeGuard(() => Promise.all([getItems(id), getStats(id)]));
const guard = await guardPage(id);
if (!guard.ok) return guard.node;
const [items, stats] = await dataPromise;
```

El guard debe resolver con lo que el layout ya pidió en el mismo request (listado + perfil
memoizados), no con un GET de detalle extra por pantalla y por mutación.

## Deduplicar por request

`React.cache` memoiza por request (sin fuga entre usuarios). Envuelve: obtener token de sesión,
perfil (`/me`), membresías/tenants, contexto de la entidad padre. Así layout, página y helpers
llaman la misma función sin multiplicar peticiones.

## Middleware / proxy

Corre en **cada** navegación, Server Action y Route Handler, no solo en la carga inicial.

- Evita llamadas de red para validar sesión cuando el token se puede verificar localmente (firma
  asimétrica + expiración con WebCrypto), manteniendo el refresco cuando está por vencer.
- En rutas públicas sin cookie de sesión no hay nada que validar: sal antes.
- Excluye del `matcher` rutas públicas por token que no necesitan sesión.

## Páginas estáticas

Landing, login y registro se sirven estáticas (○ en el build): los parámetros (`?next=`, `?invite=`)
los lee el cliente y lo dinámico se resuelve contra un Route Handler. Los redirects de usuario
autenticado los cubre el middleware.

## Streaming

- Cada bloque con su propia lectura lenta va en su `Suspense`: lo primero que se mira (contadores,
  pendientes) no espera al bloque más pesado (mapa de calor, gráfica).
- Un contador secundario en el header también puede ir en `Suspense`.

## Prefetch

- En App Router un enlace visible se prefetchea y, según versión, **se vuelve a prefetchear tras cada
  navegación y `router.refresh()`**: el coste se paga en cada cambio, no una vez. Una ráfaga de
  prefetch puede competir con la navegación real y provocar 5xx o clics perdidos.
- `prefetch={false}` en enlaces de bajo tráfico (ajustes, perfil, campana, migas, enlaces del menú
  "más"); conserva el prefetch en las 3–5 pestañas más usadas. En App Router `false` también apaga el
  prefetch por hover; verifícalo en tu versión.
- Next no prefetchea una ruta dinámica sin `loading.tsx`: añade uno (con la forma real) a las rutas
  que sí deben sentirse instantáneas.

## Caché del router

`experimental.staleTimes.dynamic` en 0 rehace el viaje al volver a una pestaña recién vista. Un valor
corto (p. ej. 30 s) hace instantáneo alternar entre pantallas; compénsalo con `router.refresh()` tras
cada mutación y resincronización de las vistas vivas.

## Refresh

- Un solo `router.refresh()` por cambio. Si un hook además pide los mismos datos por API, adopta los
  del RSC en vez de pedirlos dos veces.
- `router.replace()` ya re-renderiza el RSC: no añadas `refresh()` detrás.
- Para cambios ajenos detectados por polling, pide los datos concretos por un Route Handler
  (`/summary`) en vez de `router.refresh()`, que re-ejecuta todos los layouts y re-prefetchea.
- Peticiones de detalle que no deben encolarse tras mutaciones: GET por Route Handler, no Server
  Action (las Actions se serializan).
