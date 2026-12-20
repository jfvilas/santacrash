# Santa Crash — los pods del cluster como regalos en el trineo de Papá Noel · PRD

> **ESTADO — VALIDADO** (2026-12-19). Decisiones D1–D12 cerradas con el usuario, y A1–A4 resueltos según su
> propuesta (solo lectura, un saco por namespace, sin modo demo, renos = nodos en v0.2). Ingeniería en
> [PLAN.md](PLAN.md).
>
> Documento de definición de producto. **Previo al diseño técnico**: describe qué tiene que pasar y por qué,
> no cómo se implementa. El desglose en fases/streams vivirá en `PLAN.md`, junto a este documento.
>
> Plugin **OSS**: `@jfvilas/kwirth-plugin-santacrash`. Repo propio `github.com/jfvilas/santacrash` (rama
> `master`), anidado en `~/github/kwirth/plugins/santacrash` y gitignorado en el core. npm público y una
> entrada en el `manifest.json` raíz de `jfvilas/kwirth`. Producto y UI en inglés.

---

## 1. Resumen ejecutivo

Un canal de Kwirth donde el estado de los pods se ve como **la carga del trineo de Papá Noel** volando en una
noche de nieve. Cada pod es un **regalo**: los sanos van bien envueltos y con lazo; los que fallan se ven
—sin leer nada— rotos, humeantes, a medio envolver o **cayéndose del trineo y estrellándose contra el
suelo** (el *crash* del nombre). El trineo entero reacciona a la salud del cluster: vuela alto y contento
cuando todo va bien, y pierde altura cuando la carga se rompe.

**Criterio de éxito.** Alguien abre la pestaña en una pantalla grande y, sin leyenda ni explicación:
1. distingue en menos de 5 s si hay pods con problemas y cuántos;
2. pasa el ratón por un regalo roto y sabe qué pod es, en qué namespace y por qué falla;
3. ve en directo cómo un pod que entra en `CrashLoopBackOff` se cae del trineo, y cómo vuelve a subir
   envuelto cuando se recupera.

Y además la captura sirve para el post navideño de LinkedIn.

### Qué NO es

| No es | Qué es en realidad |
|---|---|
| Un sustituto de magnify | **Otra forma de mirar** el estado de los pods, pensada para el ambiente navideño y la pantalla de equipo |
| Un juego | No hay puntuación ni controles de juego: es una visualización viva (ver D10 para el "modo demo") |
| Una herramienta de operación | En la primera versión no escribe nada en el cluster (D9) |

## 2. El problema

Las vistas de estado de Kwirth son tablas y árboles: precisas, pero nadie las deja puestas en la TV del equipo
en diciembre. Los plugins "divertidos" de jfvilas (KubernetesXP, SDSF, WRKACTJOB) demuestran que una metáfora
reconocible hace que la gente **mire** el cluster. Falta una de temporada, que además se entiende de un
vistazo: un regalo roto se lee más rápido que una fila roja.

## 3. Personas

- **El equipo de plataforma en diciembre**: deja la pestaña en la TV de la oficina; quiere ver si algo se cae.
- **El que hace la demo de Kwirth**: necesita algo que enseñe "Kwirth ve el cluster en vivo" con gancho.
- **El de marketing / LinkedIn**: capturas y un GIF del regalo cayéndose.

## 4. Objetivos y no-objetivos

**Objetivos**
- Estado de los pods en vivo, con la metáfora de regalos, legible sin leyenda.
- Funciona con la selección de recursos estándar de Kwirth (cluster, namespaces, grupos, pods).
- Aguanta clusters reales: cientos de pods sin que la escena sea ilegible ni lenta.
- Todo el arte es **original y dibujado por nosotros** (SVG/canvas): nada de personajes, imágenes ni música
  de terceros.

**No-objetivos (v0.1)**
- Acciones sobre el cluster (borrar, reiniciar pods).
- Métricas de CPU/memoria.
- Otros kinds aparte de pods (nodos, Deployments…), salvo como agrupación.

## 5. Conceptos (la metáfora)

| Kubernetes | Santa Crash |
|---|---|
| Cluster seleccionado | La noche: cielo, luna, nieve |
| Namespace | Un **saco** / vagón del trineo, con su etiqueta |
| Controlador dueño (Deployment, StatefulSet, Job…) | Una **pila** de regalos del mismo papel |
| Pod | Un **regalo** |
| Salud global | Altura y humor del trineo, nariz de Rudolph |

### 5.1 Estado del pod → aspecto del regalo

| Estado del pod | Regalo | Animación |
|---|---|---|
| `Running` y Ready | Envuelto, lazo atado | Brilla suave |
| `Pending` / `ContainerCreating` | A medio envolver, papel abierto | Un elfo lo está envolviendo |
| `Running` no Ready | Lazo desatado | El lazo ondea |
| `CrashLoopBackOff` | **Se cae del trineo** y se estrella | Cae, choca contra el suelo, humea; vuelve a subir en cada reinicio |
| `Error` / `Failed` | Caja rota, abollada | Quieta en la nieve, bajo el trineo |
| `OOMKilled` | Caja **reventada** desde dentro | Explosión de confeti y papel |
| `ImagePullBackOff` / `ErrImagePull` | Caja **vacía** con un "?" | La etiqueta se mueve buscando |
| `Terminating` | Se desvanece | Se funde en la nieve |
| `Succeeded` (Jobs) | Regalo **abierto**: entregado | Se queda un rato y desaparece |
| `Unknown` | **Carbón** | — |
| Reinicios > 0 | Parches de cinta adhesiva (1, 2, 3+) | — |

Tamaño del regalo: fijo en v0.1 (D6).

### 5.2 El trineo

- Salud = % de pods sanos en la selección.
- ≥ 95 %: vuela alto, "Ho ho ho!"; 80–95 %: algo más bajo, Papá Noel mira atrás; < 80 %: pierde altura,
  echa humo; < 50 %: **se estrella** en la nieve (el gran *crash*), hasta que se recupera.
- La nariz de Rudolph parpadea en rojo cuando hay al menos un pod en fallo.
- Contador arriba: `🎁 Delivered N · 💥 Crashed M · ⏳ Wrapping K`.

## 6. Requisitos funcionales

- **RF1** El canal se abre sobre la selección estándar (cluster/namespace/grupo/pod) y muestra un regalo por
  pod seleccionado.
- **RF2** Altas, bajas y cambios de estado de los pods llegan **en vivo** y se animan (no hace falta recargar).
- **RF3** Hover sobre un regalo: tooltip con pod, namespace, dueño, fase, motivo (`reason`), reinicios, edad.
- **RF4** Clic sobre un regalo: panel lateral con el detalle de contenedores (estado, último motivo de
  terminación, exit code) y los últimos eventos del pod.
- **RF5** Con muchos pods, los sanos se **agrupan** en sacos con su número; los que fallan nunca se agrupan
  (siempre se ven sueltos).
- **RF6** Filtro rápido "solo los rotos".
- **RF7** Nieve y animaciones respetan `prefers-reduced-motion` y se pueden apagar en la configuración.
- **RF8** Sonido (cascabeles al entregar, golpe al estrellarse): **apagado por defecto**, sintetizado (Web
  Audio), sin ficheros de audio de terceros.
- **RF9** La escena se adapta al tamaño de la pestaña (y a pantalla completa) sin cortar regalos.
- **RF10** Autorización: la del canal (accessKey del canal y su scope); sin permisos, ni se ve ni se pide nada.

## 7. Decisiones (cerradas)

- **D1** Nombre visible **Santa Crash**, id `santacrash` (como el repo), paquete `@jfvilas/kwirth-plugin-santacrash`,
  licencia MIT (como el resto de jfvilas).
- **D2** Canal **con recursos** (`resourced: true`, `cluster: true`): usa el selector estándar de Kwirth.
- **D3** Datos de pods desde el provider core **`events`** (suscripción + LIST inicial propio para el prime),
  no informers propios.
- **D4** El back manda al front **el estado ya clasificado** (el estado de la tabla 5.1 por pod), no el objeto
  Pod entero: el front solo pinta.
- **D5** Render en **canvas 2D** (cientos de regalos animados); el panel de detalle y la barra superior en MUI.
- **D6** Tamaño de regalo fijo en v0.1 (el tamaño por `requests` queda para después).
- **D7** Agrupación (RF5) a partir de 60 regalos sanos por saco.
- **D8** Un saco por namespace; dentro, pilas por controlador dueño.
- **D9** v0.1 **de solo lectura**. Acciones ("re-envolver" = borrar pod) quedan abiertas.
- **D10** Sin "modo demo" con pods falsos en v0.1.
- **D11** Arte 100 % original en SVG/canvas, icono propio en SVG (no de una librería de iconos).
- **D12** Textos de UI en inglés; documentación de plan en español.

## 8. Lo que hay que decir en voz alta

- **Es estacional**: su vida útil "fuerte" es diciembre. Por eso v0.1 debe salir pronto y pequeña.
- **Papá Noel y Rudolph son figuras tradicionales de dominio público**, pero cualquier versión concreta
  (Coca-Cola, películas, juegos) no lo es: el dibujo tiene que ser propio y genérico.
- **Escala**: un cluster de 2.000 pods no cabe como regalos sueltos; la agrupación (RF5/D7) no es opcional.
- **Clasificar estados de pod es sutil** (init containers, `waiting.reason` vs `terminated.reason`, pods
  `Running` con un contenedor en crash): la tabla 5.1 se implementa como una función pura con tests.
- **Animaciones continuas consumen CPU** en una TV encendida todo el día: hay que pausar cuando la pestaña no
  es visible.

## 9. Criterios de aceptación

1. Con un namespace de prueba con pods en cada estado de 5.1, cada uno se ve como dice la tabla.
2. Forzar un `CrashLoopBackOff` (imagen con `exit 1`): el regalo se cae en vivo; arreglarlo: vuelve a subir.
3. Borrar un pod: se desvanece; el ReplicaSet crea otro: aparece a medio envolver y pasa a envuelto.
4. Con > 60 pods sanos en un namespace, se agrupan; los rotos siguen sueltos.
5. Tooltip y panel de detalle con los datos de RF3/RF4.
6. Pestaña oculta → la animación se para (CPU ~0).
7. e2e Playwright que despliega sus propios pods de prueba y los quita al acabar.

## 10. Abierto (resuelto el 2026-12-19)

- **A1** Acciones en v0.1 → **no**, solo lectura (D9).
- **A2** Agrupación → **un saco por namespace** (D8).
- **A3** Modo demo → **no en v0.1** (D10).
- **A4** Nodos como renos (reno cojo = nodo `NotReady`) → **v0.2**.
