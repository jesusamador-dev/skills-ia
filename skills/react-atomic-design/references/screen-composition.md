# Composición de pantalla

## Servidor y cliente

- `page.tsx` es Server Component: valida acceso, lee `searchParams`, pide en paralelo y entrega
  datos planos (serializables) a una raíz cliente (`*-content.tsx`).
- La URL es el estado compartible: tab, página, filtros, orden y la entidad abierta
  (`?itemId=`) viven en `searchParams`. Un hook tipo `useFilterParams` centraliza leer/escribir.
- Tras una mutación: `toast` + `router.refresh()` (re-ejecuta el RSC sin perder la URL).

## Patrones CRUD

| Caso | Patrón |
| --- | --- |
| Crear y editar una entidad de una lista | **Drawer** (Sheet) único bifurcado por `editingId`; sub-secciones como tabs dentro del drawer |
| Eliminar o acción destructiva | **Dialog** de confirmación que nombra la consecuencia; nunca borrado directo |
| Flujo multi-paso que debe poder recargarse o compartirse a mitad | **Ruta propia** (wizard), no drawer |
| Ajustes de un registro único (perfil, políticas, notificaciones) | Edición **en la página**, un solo Guardar + barra de cambios sin guardar |
| Detalle con mucho contenido y deep link | Drawer abierto por `?id=` en la URL; la página resuelve el deep link |

Regla rápida: si la pantalla tiene "Nuevo…" o una lista de registros, es CRUD y va en drawer.
No se crean rutas `/new` ni `/[id]/edit` para entidades de lista.

## Estados obligatorios

1. **Cargando**: `loading.tsx` con la misma geometría que el contenido (alturas de fila, columnas),
   para que nada salte. Reutiliza `skeletons/` cuando la forma se repite.
2. **Vacío**: explica y ofrece la acción principal.
3. **Error de carga**: molecule tipo `LoadErrorCard` ("No pudimos cargar X" + Reintentar). Nunca
   el estado vacío: un 500 pintado como "Sin registros" provoca duplicados.
4. **Sin permiso / módulo no contratado**: mensaje o upsell explícito, no un 404 ni una pantalla rota.
5. **Pendiente**: al filtrar, paginar o mutar, la lista se atenúa (transición) en vez de quedarse
   sin señal; el spinner va solo en el botón pulsado.
6. **No encontrado**: una entidad inexistente devuelve `notFound()`, no un skeleton eterno.

## Carga de datos y paginación

| Tamaño de la lista | Estrategia |
| --- | --- |
| Crece sin techo (clientes, pedidos, reservas) | Paginación en servidor con `page` en la URL; la API devuelve respuesta paginada |
| Mediana, sin paginación de servidor | Render por tandas en cliente ("Cargar más"), reiniciando al cambiar filtros |
| Catálogo pequeño (≲20 ítems) | Cargar todo, sin paginar a propósito |

## Formularios

- Validación en un módulo puro compartible (`lib/validation/` o `*-rules.ts`); errores junto al campo
  y un `FormAlert` común que se lleva el scroll al error.
- Errores en pestañas ocultas marcan la pestaña (punto rojo); se recalculan en render, no en estado.
- Botón primario único por drawer; acciones secundarias como `ghost`/`outline`.

## Móvil

- Cada pantalla se revisa a ancho de teléfono: tablas que pasan a tarjetas/filas, drawers como hoja
  inferior, área táctil ≥ 44px dada por el `label`/fila (no por un input que desborde).
- Gestos y estados de presión viven en primitivos (`SwipeableRow`, `PullToRefresh`, `ActionSheet`),
  no reimplementados por pantalla.
