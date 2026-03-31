## Why

El CLI actual (`@jesusamador/claude-skills`) usa subcomandos estilo gestor de paquetes (install, update, remove, status) con tracking via lock file. Esto añade complejidad innecesaria para lo que en realidad es un "copiar archivos al proyecto". El modelo estándar en la comunidad (e.g. `claude-code-templates`) es fire & forget via `npx`: instalas y listo. Además, el nombre ata las skills a Claude cuando son agnósticas de LLM.

## What Changes

- **BREAKING** Renombrar paquete de `@jesusamador/claude-skills` a `@jesusamador/ai-skills-cli`
- **BREAKING** Reemplazar subcomandos (`install`, `list`, `update`, `remove`, `status`) por flags (`--skill`, `--agent`, `--list`)
- **BREAKING** Eliminar sistema de tracking (`.skills-lock.json`, lock utils)
- Eliminar comandos `update`, `remove`, `status` — ya no aplican
- Agregar flag `--dest` para destino configurable (default: `.claude/skills/` y `.claude/agents/`)
- Soporte para múltiples names en una invocación: `--skill name1 name2 name3`
- Reescribir CLI entry point como parser de flags (zero deps, sin commander)
- Reescribir README estilo comunidad (similar a claude-code-templates)

## Capabilities

### New Capabilities

- `cli-flags`: Nueva interfaz del CLI basada en flags (`--skill`, `--agent`, `--list`, `--dest`) reemplazando subcomandos
- `fire-and-forget-install`: Instalación directa sin tracking — copia archivos y termina

### Modified Capabilities

- `documentation`: El README y package.json cambian completamente por el renombrado y nueva UX

## Impact

- `package.json`: nombre, descripción, bin, keywords — todo cambia
- `bin/cli.mjs`: reescritura completa
- `src/commands/`: se eliminan `update.mjs`, `remove.mjs`, `status.mjs`. Se reescriben `install.mjs` y `list.mjs`
- `src/utils/lock.mjs`: se elimina
- `README.md`: reescritura completa
- Breaking change para usuarios existentes del paquete npm
