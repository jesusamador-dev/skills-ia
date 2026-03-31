## Context

El CLI actual tiene 5 comandos (list, install, update, remove, status), un sistema de lock file, y 8 archivos de código. Se usa como `npx @jesusamador/claude-skills install <name>`. El modelo es más complejo de lo necesario — en la práctica el usuario instala una vez y gestiona los archivos manualmente después.

Referencia: `claude-code-templates` usa flags (`--agent`, `--skill`, `--list`) con `npx`, fire & forget, y es el estándar de la comunidad.

## Goals / Non-Goals

**Goals:**
- CLI minimalista basado en flags, optimizado para `npx`
- Zero dependencias externas (se mantiene)
- Fire & forget: copia archivos, imprime resultado, termina
- `--dest` para destino configurable (agnóstico de herramienta)
- Nombre agnóstico de LLM: `@jesusamador/ai-skills-cli`

**Non-Goals:**
- No implementar analytics, dashboard, ni plugins (a diferencia de claude-code-templates)
- No agregar dependencias (chalk, commander, inquirer, etc.)
- No UI interactiva (prompts, spinners)
- No versionado por skill individual

## Decisions

**Flags en vez de subcomandos:**
El CLI se invoca con flags directamente. `--skill`, `--agent`, `--list`, `--dest`. Sin subcomandos. Parser de flags manual con `process.argv` — no necesitamos commander para 4 flags.

Alternativa descartada: mantener subcomandos. Razón: el modelo `npx pkg --flag` es más estándar para herramientas de scaffolding.

**Eliminar lock file y comandos de gestión:**
Sin `.skills-lock.json`, sin `update`, `remove`, `status`. El usuario es dueño de los archivos después de la copia.

Alternativa descartada: mantener lock opcional. Razón: complejidad sin valor real — `npx` re-ejecutar es el "update".

**Defaults de destino:**
- `--skill` → `.claude/skills/<name>/`
- `--agent` → `.claude/agents/<name>.md`
- `--dest <path>` override: `<path>/skills/<name>/` y `<path>/agents/<name>.md`

Esto permite usar con Claude Code (default) o cualquier otra herramienta (Cursor, etc.) via `--dest`.

**Estructura de archivos simplificada:**

```
bin/cli.mjs          # Entry point: parse flags, dispatch
src/install.mjs      # Copia skills y/o agents al destino
src/list.mjs         # Imprime catálogo disponible
src/catalog.mjs      # Lee catalog.json
src/fs.mjs           # copyDir, ensureDir
catalog.json         # Catálogo de skills y agents
```

Se eliminan: `src/commands/` (directorio), `update.mjs`, `remove.mjs`, `status.mjs`, `src/utils/lock.mjs`.

**Binario:**
Nombre del bin: `ai-skills` (alias corto). Invocable como `npx @jesusamador/ai-skills-cli@latest` o `ai-skills` si se instala globalmente.

## Risks / Trade-offs

- [Breaking change para usuarios actuales] → Aceptable. Es un paquete personal con pocos usuarios externos. La simplificación vale más que la backwards compatibility.
- [Sin tracking, el usuario puede sobreescribir cambios locales] → Output claro indicando qué archivos se copiaron. El usuario decide.
- [Sin update command] → Re-ejecutar `npx ... --skill <name>` es el update. Documentar en README.
