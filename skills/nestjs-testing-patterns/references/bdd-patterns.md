# BDD con Cucumber

Lee `cucumber.js`, `tsconfig.bdd.json` y `test/bdd/support/world.ts` antes de añadir pasos. Usa los perfiles/globs reales; no reemplaces la configuración con una plantilla.

- Features y pasos se organizan **por bounded context**: p. ej. `test/bdd/features/{orders,products,domain}/` y `test/bdd/steps/{bc}/*.steps.ts`; World y hooks en `test/bdd/support/`. El nivel de test NO es una carpeta: se declara con tags (`@unit`) y el perfil filtra por tag, no por ruta.
- Usa `# language: es` para Gherkin en español y los tags del perfil adecuado. Describe reglas/resultados del negocio, no clases, métodos o detalles privados.
- Reutiliza pasos solo si expresan exactamente la misma intención; evita regex ambiguas y steps gigantes que encapsulen todo un escenario.
- Usa funciones normales con `this` tipado como el World real. El estado pertenece a cada escenario; no módulos singleton ni datos compartidos entre escenarios.
- Espera las operaciones async y captura errores solo en los pasos que prueban rechazos, verificando tipo/código y ausencia de efectos. No conviertas cualquier excepción en un escenario exitoso.
- Cucumber no ejecuta dentro de Jest: no uses `jest.fn()`/`expect` globales. Usa `node:assert/strict` y fakes tipados o el mecanismo ya configurado en support.
- Builders devuelven datos válidos completos con defaults deterministas. Evita `as any`, non-null assertions y `Partial<T> as T` para esconder campos faltantes.
- Hooks cierran módulos, conexiones y recursos creados por el escenario. Usa DB aislada cuando un escenario integra persistencia; una etiqueta `@integration` por sí sola no implica que el test pruebe DB real.

Ejecuta con el comando BDD del proyecto (p. ej. `npx cucumber-js --tags <expresion>` o un perfil existente). Comprueba escenarios realmente ejecutados, pasos indefinidos/pendientes y cleanup. BDD es útil para reglas complejas o contratos acordados; no dupliques mecánicamente cada test unitario.
