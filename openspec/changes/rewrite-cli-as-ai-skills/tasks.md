## 1. Cleanup — eliminar código obsoleto

- [x] 1.1 Eliminar `src/commands/update.mjs`, `src/commands/remove.mjs`, `src/commands/status.mjs`
- [x] 1.2 Eliminar `src/utils/lock.mjs`
- [x] 1.3 Mover `src/commands/install.mjs` → `src/install.mjs` y `src/commands/list.mjs` → `src/list.mjs`
- [x] 1.4 Mover `src/utils/catalog.mjs` → `src/catalog.mjs` y `src/utils/fs.mjs` → `src/fs.mjs`
- [x] 1.5 Eliminar directorios vacíos `src/commands/` y `src/utils/`

## 2. CLI — reescribir entry point con flags

- [x] 2.1 Reescribir `bin/cli.mjs` como parser de flags (`--skill`, `--agent`, `--list`, `--dest`, `--help`)
- [x] 2.2 Mostrar help cuando se invoca sin flags o con `--help`

## 3. Install — reescribir lógica de instalación

- [x] 3.1 Reescribir `src/install.mjs`: acepta `{ skills[], agents[], dest }`, copia archivos, imprime resultado. Sin lock file.
- [x] 3.2 Actualizar `src/list.mjs`: imprime catálogo formateado (skills y agents con descripción)

## 4. Package — renombrar y actualizar metadata

- [x] 4.1 Actualizar `package.json`: name → `@jesusamador/ai-skills-cli`, bin → `ai-skills`, description, keywords
- [x] 4.2 Reescribir `README.md` estilo comunidad: npx como uso principal, flags, catálogo, how it works, license
