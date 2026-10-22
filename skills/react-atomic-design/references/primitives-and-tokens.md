# Primitivos y tokens

## Variantes

- Variantes con `cva` + `cn()` (tailwind-merge). Las variantes describen **intención**
  (`primary`, `outline`, `ghost`, `destructive`), no colores.
- Tamaños con escala cerrada (`sm`, `md`, `lg`); nada de alturas sueltas por pantalla.

## Superficies por ancestro

Problema típico: el formulario se ve bien sobre fondo claro y cada pantalla oscura le pasa sus
colores por `className`, hasta tener N paletas ligeramente distintas.

Solución: el contenedor marca el contexto (`data-surface="dark"`) y cada primitivo trae escritas sus
variantes bajo ese ancestro, en **un** módulo (`ui/surface.ts`):

```ts
export const darkField =
  "[[data-surface=dark]_&]:border-white/15 [[data-surface=dark]_&]:bg-white/[0.06] [[data-surface=dark]_&]:text-white";
```

- El selector de ancestro pesa más que la clase base: el orden en `cn()` no importa.
- Las cadenas van literales para que Tailwind las detecte.
- Un primitivo nuevo que vaya a usarse en esas superficies escribe su variante ahí mismo.

## Tokens por rol

Define tokens semánticos y elige el **rol**, no el color que se vea bien:

| Rol | Ejemplo de token |
| --- | --- |
| Armazón (sidebar, chrome) | `bg-chrome` |
| Tarjeta / alterna / menú | `bg-surface`, `bg-surface-alt`, `bg-surface-raised` |
| Tarjeta principal de la vista (una por pantalla) | `bg-surface-hero` |
| Inversa (tooltip, chip elegido, barra de cambios) | `bg-surface-inverse text-on-inverse` |
| Estados en par fondo/texto | `bg-success-light text-success-dark` |

- Los pares de estado se usan juntos; un texto de marca sobre fondo pastel suele fallar AA.
- Claro/oscuro/sistema se resuelve con variables CSS en `:root` y `[data-theme]`; los componentes no
  llevan `dark:` salvo excepción justificada.
- Un test de contraste sobre los pares de tokens evita regresiones de AA al tocar la paleta.

## Tipografía y radios

- Escala nombrada (`text-caption`, `text-label`, `text-body`, `text-h2`…) definida en el tema; sin
  literales `text-[13px]` salvo excepciones documentadas (microtexto de calendario, cifras jumbo).
- Radios por familia: controles, tarjetas y paneles a pantalla completa con un valor cada uno.
- Tarjetas sin sombra en reposo; se sostienen con borde. La elevación se reserva a overlays.

## Invariantes en el primitivo

Cuando un fallo de uso se repite en todas las pantallas, se corrige y documenta en el primitivo:

- Área táctil: el `input` de un checkbox ocupa su caja; el área cómoda la da el `label` que envuelve
  la fila. Un input que desborda con márgenes negativos se solapa con la fila vecina.
- Cursor de mano en labels que envuelven controles (regla global, no por pantalla).
- `FormAlert` hace `scrollIntoView` al aparecer: cubre todos los drawers sin tocarlos.
- Duraciones de animación como constantes del primitivo, con 0 en `prefers-reduced-motion`.
