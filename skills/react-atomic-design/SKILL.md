---
name: react-atomic-design
description: Decidir qué nivel es cada pieza (ui, atom, molecule, organism, template o componente de ruta) al construir o refactorizar pantallas React/Next.js; composición de pantalla, estados, primitivos y tokens. Aplicar automáticamente al crear componentes, pantallas o mover piezas entre carpetas.
---

# React Atomic Design

Criterios para decidir **qué es qué** al construir una pantalla en React/Next.js (App Router) sobre
primitivos tipo Radix/shadcn y Tailwind. No es una taxonomía para clasificar por tamaño: cada nivel
se define por **qué sabe** (dominio, estado, datos) y **cuántas rutas lo usan**.

Lee primero la estructura real de `src/components/` y un ejemplo cercano; si el proyecto ya fija
convenciones (`AGENTS.md`/`CLAUDE.md`, guía de diseño), mandan sobre esta skill.

## When to Use

- Crear una pantalla, un drawer, una tarjeta o cualquier componente nuevo
- Dudar si algo va en `components/` o junto a la ruta
- Ver la misma pieza copiada en 2+ rutas, o un componente "compartido" que solo usa una
- Un componente pasa colores, tamaños de texto o variantes de tema por `className`
- Revisar un PR que añade o mueve componentes

## Niveles

| Nivel | Qué sabe | Ejemplos típicos | Pregunta de prueba |
| --- | --- | --- | --- |
| `ui/` | Nada de dominio. Comportamiento + estilo base (a11y, foco, variantes, tema) | Button, Input, Sheet, Dialog, Tabs, Table, Skeleton | ¿Serviría igual en otro producto? |
| `atoms/` | Un concepto de dominio, sin estado propio | StatusBadge, Avatar, PaymentMethodBadge, Kbd | ¿Traduce un valor del dominio a una marca visual? |
| `molecules/` | Varias piezas con **una** responsabilidad | PhoneInput, ResourcePicker, LoadErrorCard, UnsavedChangesBar, StatTile | ¿Puedes nombrar su única tarea en 3 palabras? |
| `organisms/` | Bloque de página con estado, datos o configuración propia | Sidebar, DataTable, GlobalSearch, NotificationsBell, AppHeader | ¿Tiene estado/efectos o se monta como sección entera? |
| `templates/` | Esqueleto de layout, sin datos de negocio | DashboardLayout, AuthLayout | ¿Solo coloca slots? |
| Ruta (`app/.../`) | Lo que solo existe para esa pantalla | `*-content.tsx`, `*-drawer.tsx`, `*-table.tsx`, `*-rules.ts` | ¿Lo usa una sola ruta? → se queda aquí |

Carpetas de apoyo frecuentes: `skeletons/` (formas de carga reutilizadas por varios `loading.tsx`),
`providers/` (contextos), `hooks/` y `lib/` (lógica sin JSX).

## Reglas de decisión

1. **Empieza en la ruta.** Todo componente nuevo nace junto a su pantalla. Solo **sube** a
   `components/` cuando lo usa una segunda ruta (o es claramente un primitivo). No se diseña
   "reutilizable" por adelantado.
2. **Sube al nivel más bajo que lo explique**: si no sabe de dominio, `ui/`; si traduce un valor de
   dominio, `atoms/`; si combina con una tarea, `molecules/`; si tiene estado/datos, `organisms/`.
3. **Las dependencias solo bajan**: `ui` no importa de ningún otro nivel; `atoms` solo de `ui`;
   `molecules` de `atoms`/`ui`; `organisms` de los anteriores. Un componente de ruta puede importar
   cualquiera. Si un nivel bajo necesita algo de uno alto, la pieza está mal ubicada.
4. **`ui/` no se toca para lógica de negocio.** Si un primitivo necesita saber de un estado de
   dominio, crea un atom que lo envuelva.
5. **Lógica fuera del JSX**: reglas, mapeos, filtros y cálculos van a un `.ts` puro hermano
   (`*-rules.ts`, `*-labels.ts`, `nav-config.ts`) con su test. El componente solo pinta.
6. **Los arreglos transversales van al primitivo**, no a cada uso: si un fallo se repite en cada
   pantalla (área táctil, scroll al error, cursor), se corrige una vez en `ui/` y se documenta el
   invariante en el propio archivo.
7. **Un componente no se adapta al tema con `className`.** Elige tokens por **rol** (superficie,
   texto tenue, borde de tarjeta, estado). Si necesitas `dark:` en muchos sitios, falta un token.
8. **`"use client"` solo donde hay hooks, eventos o APIs del navegador.** Un atom sin estado que se
   marca cliente arrastra a sus padres al bundle.

## Construir una pantalla (orden)

1. `page.tsx` (Server Component): lee `params`/`searchParams`, valida acceso, pide datos en
   paralelo y decide estados de error/permiso. Pasa datos planos.
2. `*-content.tsx` (cliente): filtros, tabs, apertura de drawers, `router.refresh()` tras mutar.
3. Drawers/diálogos de la ruta (`*-drawer.tsx`, `*-dialog.tsx`) cargados al abrirse.
4. Estados explícitos: `loading.tsx` con la forma final, vacío, error de carga (distinto del
   vacío), sin permiso.
5. Revisa qué piezas ya existen en `components/` antes de escribir una nueva.

## Deep Dive (References)

| Topic | File |
| --- | --- |
| Criterios por nivel, casos frontera, cuándo subir/bajar, nombres y barrels | `references/level-criteria.md` |
| Composición de pantalla: RSC/cliente, CRUD en drawer, wizards, ajustes, estados, paginación | `references/screen-composition.md` |
| Primitivos `ui/`: variantes, superficies por ancestro, tokens por rol, tipografía, invariantes | `references/primitives-and-tokens.md` |

## Anti-patterns

- Carpeta `shared/`/`common/` en una ruta o componentes "genéricos" con una sola consumidora
- Primitivo con props de dominio (`<Button status="paid">`) en vez de un atom
- Copiar el mismo bloque (Card + EmptyState + Reintentar) en 3 pantallas en vez de una molecule
- Organism que recibe 15 props para servir a dos pantallas distintas: son dos componentes
- Colores, `text-[13px]` o variantes oscuras pasadas por `className` desde la pantalla
- Pintar un error de carga como lista vacía ("Sin pagos"): invita a registrar de nuevo lo que existe
