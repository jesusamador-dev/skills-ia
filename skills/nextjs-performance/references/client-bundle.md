# Bundle de cliente

Mide el JS comprimido por ruta antes y después. Objetivo: que cada pantalla descargue lo que pinta
en su primer render y nada más.

## Drawers y diálogos: cargar al abrir

Un drawer se monta siempre (`open={false}`) para animar el cierre, así que con import normal su
formulario, validación y selectores viajan en el bundle aunque nadie lo abra. `next/dynamic` solo no
basta: un componente renderizado se descarga al renderizarse.

Patrón `lazyOnOpen`: no monta hasta la primera apertura, precarga el chunk en ocio y desde ahí queda
montado (el cierre sigue animando).

```tsx
"use client";
import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";

export function lazyOnOpen<P extends object>(
  loader: () => Promise<ComponentType<P>>,
  isOpen: (props: P) => boolean = (p) => (p as { open?: boolean }).open === true,
): ComponentType<P> {
  let pending: Promise<ComponentType<P>> | null = null;
  const load = () => (pending ??= loader());
  const Lazy = lazy(() => load().then((c) => ({ default: c })));

  function LazyOnOpen(props: P) {
    const open = isOpen(props);
    const [hasOpened, setHasOpened] = useState(open);
    if (open && !hasOpened) setHasOpened(true); // derivado en render: sin frame vacío

    useEffect(() => {
      if (hasOpened) return;
      const preload = () => void load().catch(() => { pending = null; });
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(preload, { timeout: 5000 });
        return () => window.cancelIdleCallback(id);
      }
      const id = window.setTimeout(preload, 2500); // Safari
      return () => window.clearTimeout(id);
    }, [hasOpened]);

    if (!hasOpened) return null;
    return <Suspense fallback={null}><Lazy {...props} /></Suspense>;
  }
  return LazyOnOpen;
}

// Uso
const EditItemDrawer = lazyOnOpen(() => import("./edit-item-drawer").then((m) => m.EditItemDrawer));
const ItemDetail = lazyOnOpen(
  () => import("./item-detail-drawer").then((m) => m.ItemDetailDrawer),
  (p) => p.itemId != null,
);
```

- No aplica a drawers que traen su propio botón disparador dentro (el botón debe pintarse ya).
- Estado que la pantalla necesita antes de abrir (p. ej. un borrador) se mueve a un `.ts` aparte
  para no importar el drawer.

## Componentes pesados

- Gráficas, editores, mapas: `next/dynamic(() => import(...), { ssr: false })` en un componente
  hoja propio, con skeleton del mismo tamaño.
- Quita dependencias que ya no se usan; revisa `package.json` al cerrar una feature.

## SDKs de terceros bajo demanda

Pagos, push, auth secundaria, mapas: `await import("sdk")` dentro de la acción que los usa.

```ts
async function enablePush() {
  const { getMessaging, getToken } = await import("firebase/messaging");
  // ...
}
```

- Las comprobaciones de disponibilidad (`isPushAvailable`) miran APIs del navegador, no el SDK.
- Analítica, monitoreo y widgets de feedback arrancan en `requestIdleCallback` tras pintar.

## Imports que inflan

- Librerías con objeto namespace que arrastran locales/plugins: importa de la forma que permita
  tree-shaking. Ejemplo: `import * as z from "zod"` en vez de `import { z } from "zod"` (el objeto
  `z` trae todos los idiomas de mensajes). Fíjalo con una regla de ESLint:

```js
"no-restricted-syntax": ["error", {
  selector: "ImportDeclaration[source.value='zod'][importKind!='type'] > ImportSpecifier[imported.name='z'][importKind!='type']",
  message: 'Usa `import * as z from "zod"`.',
}],
```

- Barrels que re-exportan componentes cliente pesados: importa del archivo directo.
- `"use client"` innecesario en hojas sin hooks convierte en cliente a sus padres.

## Fuentes e imágenes

- Fuentes con `next/font` (self-hosted, same-origin, precargadas) y solo los pesos usados. Nada de
  `<link rel="stylesheet">` a un CDN de fuentes en el `<head>`: es un viaje render-blocking.
- Imágenes fuera de pantalla (avatares en tablas) con `loading="lazy"` y `decoding="async"`, o
  `next/image` con tamaños declarados.
