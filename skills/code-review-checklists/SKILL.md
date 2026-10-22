---
name: code-review-checklists
description: Code review especializado para proyectos NestJS. Revisa Clean Architecture, DDD, NestJS patterns, rendimiento de queries, seguridad multi-tenant y cumplimiento de convenciones. Usar cuando se revisa código, se buscan problemas de rendimiento o se valida arquitectura.
---

# Code Review Checklists

Code review especializado para proyectos NestJS. Cubre arquitectura, DDD, rendimiento y seguridad.

## When to Use

- Revisar código nuevo o modificado
- Buscar problemas de rendimiento en queries
- Validar cumplimiento de Clean Architecture
- Verificar seguridad multi-tenant
- Auditar DI wiring y module structure

## Reference Guide

| Topic                     | Reference                              | Load When                                       |
| ------------------------- | -------------------------------------- | ----------------------------------------------- |
| Checklist de arquitectura | `references/architecture-checklist.md` | Revisando estructura de módulos y dependencias  |
| Checklist de rendimiento  | `references/performance-checklist.md`  | Buscando N+1, queries lentos, memory leaks      |
| Checklist de seguridad    | `references/security-checklist.md`     | Revisando auth, multi-tenancy, input validation |

## Quick Reference

### Severity Levels

- **CRITICAL**: Blocks merge. Architecture violations, security holes, data corruption risk.
- **WARNING**: Should fix. Performance issues, missing patterns, incomplete implementation.
- **INFO**: Nice to fix. Style, naming, minor improvements.

### Output Format

```markdown
## Code Review: {scope}

### CRITICAL

- **[Category]** `file:line` — Description. Fix: suggestion.

### WARNING

- **[Category]** `file:line` — Description.

### INFO

- **[Category]** `file:line` — Description.

### Summary

- Critical: N | Warning: N | Info: N
- Verdict: APPROVE / REQUEST CHANGES / BLOCK
```

### Top 5 Things to Check

1. **Domain imports** — Does domain/ import from @nestjs/\*, @prisma/client, or infrastructure?
2. **Tenant isolation** — Do all queries filter by tenantId?
3. **N+1 queries** — Are there DB calls inside loops?
4. **Missing guards** — Do endpoints have authentication, tenant-context and permission guards?
5. **Symbol DI** — Are interfaces injected via Symbol tokens?
