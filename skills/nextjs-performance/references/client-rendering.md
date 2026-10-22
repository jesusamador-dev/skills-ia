# Render e interacción

## Respuesta inmediata

- **Optimista donde el resultado es casi seguro**: confirmar, marcar llegada, cobrar → parchea la
  celda/fila con `useOptimistic` mientras vuelve el `router.refresh()`. Acciones que liberan recursos
  (cancelar, no-show) esperan confirmación del servidor.
- **Selectores con revert**: el valor nuevo se muestra al momento y vuelve al anterior si falla.
- **Detalle al instante**: al abrir una fila, escribe `?id=` con `history.pushState` (sin ir al
  servidor), abre el drawer con los datos de la fila y pide la ficha completa por Route Handler. El
  deep link y el refresh tras mutar siguen resolviéndose en el RSC.
- **Transiciones que atenúan**: cambiar filtro, página o día va en `startTransition`; la lista se
  atenúa con el `isPending`. Si filtros y tabla son componentes distintos, comparte el pending en un
  hook/contexto de página (`useListTransition`).
- Spinner solo en el botón pulsado, no en todo el drawer.

## No repintar lo que no cambió

- **Coloca el estado abajo**: el borrador de un wizard vive en el wizard y sube solo al confirmar; el
  reloj que tickea cada minuto es su propio componente.
- **Filas memoizadas** (`memo`) con **un handler estable por id** (`useCallback` que recibe el id),
  no closures nuevas por fila en cada render. Escribir en una fila no repinta las otras.
- **Derivaciones con `useMemo`** cuando recorren listas: filtros, stats (varios `.filter` → un solo
  recorrido), grids de calendario.
- **Índices**: `Map` por id o por fecha en vez de `.find()`/`.filter()` por fila (O(1) vs O(n²)).
- **Formateadores cacheados**: `Intl.DateTimeFormat`/`NumberFormat` creados una vez por
  locale/zona, no en cada celda.
- **Compara antes de `setState`** en sondeos que suelen devolver lo mismo.
- Referencias estables para opciones de selects/combobox.

## Polling

- Solo con la pestaña visible (`document.visibilityState`); al volver, consulta en el acto con un
  cursor que recoja lo cambiado mientras estuvo oculta.
- No reiniciar el intervalo por cada dato nuevo; las páginas ya cargadas viven en un `ref`.
- Backoff exponencial acotado para esperas largas (pagos, importaciones).
- Detén el polling en vistas que no pintan esos datos.
- Tareas de mantenimiento automáticas (re-sincronizar plantillas, registrar tokens) con límite de
  frecuencia y solo si algo cambió (token rotado).

## Listeners

- Un listener global compartido (`useClickOutside`) en vez de uno por dropdown; suscrito solo
  mientras está abierto; `{ passive: true }`.
- Callbacks en `ref` para no re-enganchar listeners en cada render del padre.

## Animación

- Duraciones cortas para lo que se abre en cada clic (drawer ~200 ms abrir / ~150 ms cerrar); el
  desmontaje usa la misma constante; 0 con `prefers-reduced-motion`.
- View Transitions de página sin tiempo muerto entre salida y entrada: cuando la navegación ya es
  rápida, la animación pasa a ser lo más lento.
- Fondos animados fuera del árbol que se repinta al teclear.

## Resiliencia de flujos largos

Flujos de varios minutos (altas, wizards) guardan el borrador en `sessionStorage` y lo vuelcan al
ocultarse la pestaña (`visibilitychange`): el navegador puede descartar la pestaña en segundo plano
(ahorro de memoria, webviews móviles). Al confirmar se limpia, para no ofrecer recrear algo que ya se
creó.
