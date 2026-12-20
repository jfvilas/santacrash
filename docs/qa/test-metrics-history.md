# Santa Crash (plugin) — histórico de métricas de test

> Registro **incremental** de la suite del plugin, una fila por **CL9 / tag**. En cada cierre se **añade**
> una fila arriba (punto 2 de la CL9); **no se sobrescribe**, porque es un histórico.
>
> **De dónde sale cada dato:**
> - **Harness**: los tests que cuenta `npm test` (`node --test` sobre los bundles de esbuild) en `plugins/santacrash/`.
>   El front se prueba con React y MUI sustituidos por un stub: la lógica del canal, no el pintado.
> - **Cobertura**: `COVERAGE=1 npm test`, medida con **c8** y llevada a `src/` con los source maps. El lienzo
>   (`scene/`) y los componentes React se pintan en el navegador: los cubren el e2e y el `preview/`, no el harness.
> - **e2e**: `plugins/santacrash/e2e/`, un Playwright aislado contra el dev en marcha. No es destructivo: crea su
>   namespace `santacrash-e2e` con sus pods de prueba si no existe y lo borra al final solo si lo creó él.

| Fecha | Versión / tag | Harness | Cobertura (líneas / ramas / funcs) | e2e (specs / casos) | Notas |
|---|---|---|---|---|---|
| 2026-12-20 | `plugin/santacrash@0.1.0` | **84** | **51,92% / 89,71% / 38,79%** | 1 / 12 | **Primera versión (S1–S5).** Los pods como regalos en el trineo de Papá Noel: diez estados (D14), un saco por namespace con agrupación de los sanos, trineo que vuela, echa humo o se estrella según la salud, halo rojo y «!» en los rotos, tooltip, la carta del pod a Santa con contenedores y eventos, *Only broken*, leyenda con conteos, ajustes (nieve, animación, sonido) desde Start y desde ⋮, y barra de Kwirth con drawer en pantalla completa. |
