# Criterios por nivel

Los ejemplos son ilustrativos; localiza el equivalente real en `src/components/` antes de crear.

## `ui/` — primitivos sin dominio

- Envuelven Radix/headless (Dialog, Sheet, Tabs, Select, Tooltip) o elementos nativos con estilo
  base, foco visible, estados (`disabled`, `aria-invalid`) y variantes con `cva`.
- Conocen el **tema** (superficies, densidad, movimiento reducido), nunca el negocio.
- Pueden exportar helpers de estilo compartidos (`field-styles.ts`, `overlay-styles.ts`) para que
  todos los campos u overlays se vean igual.
- Prueba: si cambias el producto entero, el archivo no cambia.

Casos frontera:
- `EmptyState`, `Pagination`, `FileUpload`: siguen siendo `ui/` si no nombran entidades.
- Un `Turnstile`/captcha o un `PullToRefresh` son primitivos de comportamiento: `ui/`.

## `atoms/` — un concepto de dominio, sin estado

- Traducen un valor del dominio a una marca visual: `StatusBadge` (estado → par de color + texto),
  `PaymentMethodBadge`, `Avatar` (iniciales y foto), iconos de categoría.
- El mapeo estado → variante vive **en el atom**, no en cada pantalla. Si dos estados distintos
  comparten color pero significan cosas diferentes, se les da variante propia (con comentario).
- Sin efectos ni fetch. Normalmente Server-compatible (sin `"use client"`).
- Un icono de marca o glifo que comparten varias rutas (p. ej. el de Google en login, registro y
  perfil) sube aquí en cuanto lo usa la segunda.

## `molecules/` — una responsabilidad

- Combinan átomos/primitivos para una tarea nombrable: `PhoneInput` (lada + número + validación
  E.164), `LoadErrorCard` (Card + EmptyState + Reintentar), `UnsavedChangesBar`, `CopyLinkButton`,
  `StatTile`, `SettingsPageHeader`, un `ModuleGate` que decide si mostrar contenido o upsell.
- Pueden tener estado local mínimo de UI (abierto/cerrado, valor de un input) y usar
  `useRouter` para una acción acotada (`router.refresh()` en Reintentar).
- Documentan **por qué existen** en el JSDoc cuando nacen de una lección (p. ej. "un 500 nunca se
  pinta como vacío").
- Si su nombre necesita "y" ("FiltersAndTable"), son dos.

## `organisms/` — bloques con estado, datos o configuración

- Sección entera de página o chrome: `Sidebar`, `AppHeader`, `MobileNav`, `GlobalSearch`,
  `NotificationsBell`, `DataTable`, una grilla de agenda, banners de cuenta, pantallas completas de
  error/mantenimiento.
- Su configuración y lógica pura van en `.ts` hermanos con test (`nav-config.ts`,
  `more-menu.ts` + `more-menu.test.ts`); el `.tsx` pinta.
- Fixtures de test en `__fixtures__/` junto a ellos.
- Si un organism solo vive en una ruta, es un componente de ruta aunque sea grande.

## `templates/` — esqueleto

- Colocan slots (sidebar, header, contenido, barra móvil) y fondos de pantalla; no piden datos de
  negocio. `DashboardLayout`, `AuthLayout`, un shell de onboarding a pantalla completa.

## Componentes de ruta

Viven junto a `page.tsx` con nombres por rol:

| Archivo | Rol |
| --- | --- |
| `page.tsx` | RSC: acceso, lectura de params, fetch en paralelo |
| `loading.tsx` | Skeleton con la forma final |
| `*-content.tsx` / `*-client.tsx` | Raíz cliente de la pantalla |
| `*-drawer.tsx`, `*-dialog.tsx` | Crear/editar, confirmar |
| `*-table.tsx`, `*-filters.tsx`, `*-section.tsx` | Partes de la pantalla |
| `*-rules.ts`, `*-labels.ts`, `*-errors.ts` | Lógica pura, textos, mensajes (con `*.test.ts`) |
| `use-*.ts` | Hooks solo de esta ruta |

## Subir y bajar de nivel

- **Subir**: al segundo consumidor real. Mueve, ajusta props al caso común y borra la copia.
- **Bajar**: un componente compartido que hoy usa una sola ruta vuelve a la ruta; uno que acumuló
  props condicionales para servir a dos casos se parte en dos.
- **Promover lógica**: una función usada por 2+ rutas pasa a `lib/<area>/` con su test.

## Barrels y nombres

- `index.ts` por nivel si el proyecto lo usa; no re-exportes componentes pesados o cliente desde
  un barrel que importan Server Components (arrastra el chunk).
- PascalCase en `components/`; kebab-case en archivos de ruta (sigue la convención existente).
