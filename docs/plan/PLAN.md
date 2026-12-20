# Santa Crash — plan

> **ESTADO — CERRADO** (2026-12-20). S1–S5 hechos; publicado `@jfvilas/kwirth-plugin-santacrash@0.1.0`. Cuelga del [PRD](PRD.md) (D1–D12, validado el 2026-12-19) y
> no repite ni su problema ni sus decisiones de producto.
>
> **Dónde vive:** `~/github/kwirth/plugins/santacrash`, repo anidado (rama `master`, identidad `jfvilas`)
> gitignorado en el core, con `origin` = **github.com/jfvilas/santacrash**. Se sube con
> `git push git@github-jfvilas:jfvilas/santacrash.git master`.
>
> Documento **vivo y append-only**. Se para al final de **cada stream**: commit, informe y OK antes del
> siguiente.

## 1. Lo que el código ya da (verificado el 2026-12-19)

| Necesidad | Qué hay | Dónde |
|---|---|---|
| Esqueleto del canal | Scaffolder: back `IChannel`, front `ChannelNotStarted`, setup, build/watch con los globals de Kwirth | `tools/create-kwirth-plugin.mjs` del core |
| Pods en vivo | Provider core `events`: `addSubscriber('events', this, { kinds: ['Pod'], syncInstances: false })`, entrega por `processProviderEvent`. **No reproduce el estado inicial**: LIST propio al arrancar | `plugins/censor/src/back/index.ts:209` (mismo patrón, solo Pod) |
| Selección de recursos | Canal `resourced: true`: el core llama a `addObject(ws, config, ns, pod, container)` por cada objeto de la selección | esqueleto generado, `src/back/index.ts` |
| Sprites en canvas | SVG como texto → `Image` con data URL → `drawImage` | `plugins/depthcharge/src/front/AbyssPatrolSprites.ts` |
| Navegador para previsualizar | Chromium de Playwright en `~/.cache/ms-playwright` | — |

## 2. Arquitectura

| Decisión | Por qué |
|---|---|
| **Escena separada de React**: `src/front/scene/` es TypeScript puro (canvas 2D), sin MUI ni Kwirth; el componente de la pestaña solo le pasa el canvas, el tamaño y los regalos | Se puede previsualizar y probar fuera de Kwirth (el arte se itera en minutos, no en rebuilds del core), y el bucle de animación no pasa por React |
| **Arte como código**: cada sprite es una función `pose → string SVG` (`src/front/scene/art/*.ts`); se rasteriza **una vez por pose y por escala** a un `HTMLImageElement` cacheado | Arte 100 % propio (D11), animable (patas de los renos, humo, Papá Noel mirando atrás) sin ficheros binarios ni editores externos |
| **Fondo procedural en capas** (cielo, estrellas, luna, montañas lejanas, colinas con pinos y pueblo, nieve delante) con parallax | Escala a cualquier tamaño de pestaña sin pixelarse (RF9) y se mueve dando sensación de vuelo |
| **Previsualización**: `preview/` (no se publica) monta la escena en una página suelta con controles de pose y salud; `preview/shot.mjs` saca capturas con el Chromium de Playwright | Revisar el arte con capturas, y que el usuario lo vea sin desplegar nada |
| Bucle con `requestAnimationFrame`, parado con `document.hidden` (PRD §8) y reducido con `prefers-reduced-motion` (RF7) | CPU de una TV encendida todo el día |

## 3. Streams

| Stream | Qué entrega | Estado |
|---|---|---|
| **S1 — Arte de la escena** | Fondo nocturno en capas (cielo, estrellas, luna, montañas, colinas nevadas con pinos y pueblo iluminado, nieve), **trineo**, **Papá Noel** y **renos** (con Rudolph y su nariz), con sus poses: vuelo (galope en 4 fotogramas), mirando atrás, humeando, estrellado en la nieve. Página de previsualización y capturas | hecho |
| S2 — Arte de los regalos | Los 10 aspectos de PRD §5.1 (envuelto, a medio envolver con elfo, lazo suelto, cayendo y estrellado, roto, reventado, vacío, desvaneciéndose, abierto, carbón), parches por reinicio, sacos por namespace con etiqueta y contador de agrupados | hecho |
| S3 — Back | Suscripción a Pod de `events` + LIST inicial; clasificación pura `pod → estado` (tabla PRD §5.1) **con tests**; mensajes al front con el estado ya clasificado (D4); detalle del pod y sus eventos (RF4) a petición | hecho (tests) |
| S4 — Front vivo | La escena con datos reales: sacos por namespace (D8), pilas por dueño, agrupación desde 60 sanos (D7), salud del trineo (PRD §5.2), contador, tooltip (RF3), detalle (RF4, carta a Santa en pergamino), filtro de rotos (RF6), animaciones de transición, configuración (nieve/animación/sonido), sonido Web Audio apagado por defecto (RF8) | hecho |
| S5 — Cierre | e2e Playwright que despliega sus pods de prueba en cada estado y los quita (PRD §9), icono SVG propio, README final, licencia, publicar 0.1.0 (npm `@jfvilas`, manifest raíz y fila en el README de `jfvilas/kwirth`) | hecho (0.1.0) |

## 3.1 Tipos nuevos de S1 (a validar)

Todos **solo de front** (`src/front/scene/SceneTypes.ts`): no cruzan al back, así que no van a `src/common`.

```ts
/** Lo que hace Papá Noel. */
export enum ESantaPose {
    Happy = 'happy',          // saluda con el brazo: "Ho ho ho!"
    LookBack = 'lookback',    // se gira a mirar la carga
    Scared = 'scared',        // brazos arriba, el trineo humea
    Dazed = 'dazed'           // estrellado, estrellitas girando sobre la cabeza
}

/** Lo que hace un reno (el fotograma del galope va aparte, 0..3). */
export enum EReindeerPose {
    Gallop = 'gallop',
    Down = 'down'             // tumbado en la nieve tras el crash
}

/** Estado del trineo entero, derivado de la salud (umbrales del PRD §5.2: 95 / 80 / 50 %). */
export enum ESleighMood {
    Flying = 'flying',
    Worried = 'worried',
    Smoking = 'smoking',
    Crashed = 'crashed'
}

/** Opciones de la escena (RF7). */
export interface ISceneOptions {
    snow: boolean
    motion: boolean           // false = prefers-reduced-motion o apagado en la config: escena quieta
}

/** Lo que la escena necesita saber del cluster en S1. S2/S4 le añadirán los regalos. */
export interface ISceneState {
    health: number            // 0..1, % de pods sanos
    failing: number           // pods en fallo (nariz de Rudolph)
}

/** Partículas internas del fondo y del humo. */
export interface IStar { x: number; y: number; r: number; phase: number }
export interface ISnowflake { x: number; y: number; r: number; speed: number; drift: number }
export interface ISmokePuff { x: number; y: number; r: number; age: number; life: number }
```

Sin tipos nuevos en las funciones de arte: `sleighSvg(crashed: boolean): string`,
`santaSvg(pose: ESantaPose): string`, `reindeerSvg(pose: EReindeerPose, frame: number, rudolph: boolean): string`.
La clase `Scene` expone `resize(width, height, dpr)`, `setState(ISceneState)`, `setOptions(ISceneOptions)`,
`start()`, `stop()` y `renderAt(timeMs)` (para capturas deterministas).

## 3.2 S2 — decisiones y tipos nuevos (a validar)

**Lo que sale al pasar el PRD a la escena real:**

- **D13 (nueva) — Sacos que no caben: vagones.** Un saco por namespace (D8) no cabe en la caja del trineo cuando
  hay varios namespaces. Propuesta: la caja lleva el primer saco y **el resto van en vagones** (trineos pequeños
  enganchados detrás). La escena se reduce para que quepan, hasta un tamaño mínimo; si aun así no caben, los
  namespaces **sin ningún pod en fallo** se juntan en un único saco `+N namespaces`. Un namespace con algún pod
  roto **siempre** tiene su saco.
- **D7 (ajuste) — Agrupar cuando no caben, no a partir de 60.** Con el tamaño de regalo fijo (D6), en un saco caben
  unos 12–20 regalos, no 60. Propuesta: se dibujan sueltos los que caben (**primero los rotos**, siempre) y el resto
  de sanos se cuenta en la etiqueta del saco (`web-shop · 🎁 ×57`).
- **PRD §5.1 (ajuste) — Solo cae el `CrashLoopBackOff`.** "Error/Failed quieto en la nieve bajo el trineo" no
  funciona con el paisaje desplazándose (se quedaría atrás o patinaría). Propuesta: roto, reventado, vacío, carbón,
  etc. **se quedan en su saco**, con su aspecto; solo el `CrashLoopBackOff` **se cae, se estrella en la nieve,
  humea y vuelve a subir** (en bucle, como el reinicio del pod).

**Tipos nuevos:**

```ts
// src/common/SantacrashTypes.ts — cruza back↔front: el back clasifica (D4), el front solo pinta
export enum EPresentState {
    Wrapped = 'wrapped',      // Running y Ready
    Wrapping = 'wrapping',    // Pending / ContainerCreating
    Untied = 'untied',        // Running, no Ready
    Falling = 'falling',      // CrashLoopBackOff
    Broken = 'broken',        // Error / Failed
    Burst = 'burst',          // OOMKilled
    Empty = 'empty',          // ImagePullBackOff / ErrImagePull
    Fading = 'fading',        // Terminating
    Opened = 'opened',        // Succeeded
    Coal = 'coal'             // Unknown
}

export interface IPresent {
    namespace: string
    name: string              // el pod
    owner: string             // 'Deployment/web', '' si no tiene dueño: elige el papel del regalo
    state: EPresentState
    restarts: number          // parches de cinta
}
// Lo que piden el tooltip y el panel (motivo, edad, contenedores) se propondrá en S3, con el back.

// src/front/scene/SceneTypes.ts
export interface ISceneState {
    health: number
    failing: number
    presents: IPresent[]      // NUEVO campo
}

/** El saco de un namespace, ya repartido por la escena. */
export interface ISack {
    namespace: string         // o '+N namespaces' (D13)
    shown: IPresent[]         // los que se pintan sueltos: rotos siempre, sanos mientras quepan
    grouped: number           // sanos que no caben, contados en la etiqueta
}
```

Arte sin más tipos: `presentSvg(state: EPresentState, paper: number, restarts: number): string` (`paper` = índice de
papel sacado de un hash del dueño), `sackSvg(): string`, `wagonSvg(): string`, `elfSvg(): string` (el elfo que
envuelve los `Wrapping`). La previsualización genera regalos de prueba por URL (`?ns=4&pods=60&broken=…`).

## 3.3 S3 — el back: diseño y tipos nuevos (a validar)

**Lo que el código ya da (verificado el 2026-12-19, `back/src/index.ts` del core):**

- En un canal `resourced`, **el core decide qué pods entran**: abre su propio watch sobre la selección
  (namespace / grupo / pod / contenedor), comprueba la accessKey y llama a `addObject(ns, pod, contenedor)` por
  cada contenedor de cada pod que aparece (también los que ya existen al arrancar), y `deleteObject(ns, pod, '')`
  cuando se borra. Con vista `cluster` (y `cluster: true` en el canal) llama una vez con `'*all'`.
- Lo que el core **no** manda son los cambios de estado (un pod que entra en `CrashLoopBackOff`): eso sale del
  provider **`events`** (`addSubscriber('events', this, { kinds: ['Pod'] })` → `processProviderEvent('events',
  { type, obj })`, el Pod tal cual), como hace `censor`. No reproduce lo que ya existe.
- Eventos del pod (RF4): `clusterInfo.getProvider('events', this).getData({ namespace, kind: 'Pod', name, limit })`,
  como `magnify`. Tipos de Kubernetes: `import type { V1Pod, CoreV1Api } from '@kubernetes/client-node'` como
  devDependency (solo tipos, como `sdsf`).

**Diseño:**

1. **Quién está = el core; cómo está = `events`.** `addObject` mete el pod en la instancia (sin repetir por
   contenedor: `containsAsset` dice la verdad) y lo lee **una vez por namespace** (`listNamespacedPod`, compartido
   por todos los pods de ese namespace que llegan seguidos) para tener su estado inicial. `deleteObject` lo
   saca. Vista `cluster` (`'*all'`): `listPodForAllNamespaces` y entra todo lo que llegue de `events`.
2. `events` se suscribe con la **primera** instancia y se da de baja con la última y en `cleanup()`.
3. **Clasificación pura** `classifyPod(pod): EPresentState` en `src/back/classify.ts`, con tests de cada fila
   de PRD §5.1 y los casos raros (init containers, `Running` con un contenedor en crash, OOM en bucle, desalojado,
   `deletionTimestamp`). Orden: Terminating → Succeeded → Unknown → **OOMKilled** (también el que está en bucle:
   la tabla dice reventado) → CrashLoopBackOff → ImagePull → errores de arranque/`Failed` → Pending →
   Running Ready / no Ready.
4. **Dueño**: el primer `ownerReference`; un `ReplicaSet` `web-7d9c8` se cuenta como `Deployment/web` (misma
   convención de nombres que usa el core), así un despliegue nuevo no cambia el papel de sus regalos.
5. **Al front solo cambios**: al arrancar, todo lo que hay en un mensaje; luego, solo lo que cambia de aspecto o
   de datos visibles, y los que se van.
6. `getChannelData`: `cluster: true` (D2).

**Tipos nuevos:**

```ts
// src/common/SantacrashTypes.ts

export interface IPresent {               // CAMPOS NUEVOS para el tooltip (RF3)
    namespace: string
    name: string
    owner: string
    state: EPresentState
    restarts: number
    phase: string                         // NUEVO: la fase de Kubernetes, tal cual (Pending, Running…)
    reason: string                        // NUEVO: CrashLoopBackOff, OOMKilled, ErrImagePull…; '' si no hay
    created: string                       // NUEVO: creationTimestamp ISO, para la edad
}

export enum ESantacrashCommand {
    Detail = 'detail'                     // RF4: el panel de un regalo
}

export enum EContainerState {
    Running = 'running',
    Waiting = 'waiting',
    Terminated = 'terminated'
}

// front → back (ya existe, se le añaden campos)
export interface ISantacrashMessage extends IInstanceMessage {
    msgtype: 'santacrashmessage'
    command: ESantacrashCommand
    namespace: string
    name: string
}

// back → front (ya existe: se le quita `text` y se le ponen estos)
export interface ISantacrashMessageResponse extends IInstanceMessage {
    msgtype: 'santacrashmessageresponse'
    presents?: IPresent[]                 // los que llegan o cambian
    removed?: string[]                    // 'namespace/name' de los que se van
    detail?: IPresentDetail               // respuesta a Detail
}

export interface IPresentDetail {
    namespace: string
    name: string
    containers: IPresentContainer[]
    events: IPresentEvent[]               // los últimos 10, el más reciente primero
}

export interface IPresentContainer {
    name: string
    init: boolean
    ready: boolean
    state: EContainerState
    reason: string
    exitCode?: number                     // del último terminado, si lo hay
    restarts: number
}

export interface IPresentEvent {
    type: string                          // Normal / Warning, tal cual viene de Kubernetes
    reason: string
    message: string
    time: string
}

// src/back/index.ts (internos)
interface IInstance {                     // el del esqueleto: `assets` (IAsset, que se borra) pasa a ser…
    instanceId: string
    accessKey: AccessKey
    config: ISantacrashInstanceConfig
    cluster: boolean                      // vista cluster ('*all')
    pods: Map<string, IPresent>           // clave 'namespace/name'
}

/** Lo que el canal usa del ClusterInfo del core (estructural: una extensión no importa el core). */
interface ISantacrashClusterInfo {
    coreApi: Pick<CoreV1Api, 'listNamespacedPod' | 'listPodForAllNamespaces'>
    addSubscriber(providerId: string, subscriber: IProviderSubscriber, config: unknown): void
    removeSubscriber(providerId: string, subscriber: IProviderSubscriber): void
    getProvider(providerId: string, subscriber: IProviderSubscriber): IProviderHandle | undefined   // tipos de kwirth-common-back
}
```

`paused` del `IInstance` del esqueleto se borra: el canal no es pausable.

## 3.4 S4 — el front vivo: diseño, una decisión y tipos nuevos (a validar)

**Decisión (D14, nueva) — qué cuenta como sano.** El PRD dice "salud = % de pods sanos" sin decir qué es un pod
sano. Propuesta, que es también el contador de PRD §5.2:

| Contador | Estados | ¿Cuenta como fallo? |
|---|---|---|
| 🎁 Delivered | `Wrapped`, `Opened` | no |
| ⏳ Wrapping | `Wrapping`, `Untied`, `Fading` | no (de paso: un despliegue no hace bajar el trineo) |
| 💥 Crashed | `Falling`, `Broken`, `Burst`, `Empty`, `Coal` | **sí** |

`salud = 1 − crashed / total` (1 sin pods); `failing` (nariz de Rudolph) = crashed.

**Diseño de la pestaña** (todo con lo que pide el PRD, nada más):

- Arriba, una línea fina: el contador (`🎁 Delivered 41 · 💥 Crashed 3 · ⏳ Wrapping 2`) y un interruptor
  **Only broken** (RF6). Debajo, el canvas a todo el alto (patrón de altura medida).
- **Hover** sobre un regalo → tooltip (RF3): pod, namespace, dueño, estado en palabras, motivo, reinicios, edad.
- **Clic** → panel lateral derecho dentro de la pestaña (RF4), con su X para cerrar: cabecera con el resumen, y
  **listas** (no tablas) de contenedores y de eventos. Se pide `Detail` al back al abrir.
- **Settings**: el diálogo de setup del esqueleto, con tres interruptores — Snow, Animation, Sound (apagado por
  defecto, RF8). Tamaño fijo. Animation se apaga sola con `prefers-reduced-motion` (RF7).
- **Transiciones** (PRD §9.3): un regalo nuevo aparece con un pequeño "pop"; uno que se va se desvanece ~1 s
  (se pinta como `Fading` hasta irse). Sin tipos nuevos: dos `Map` en la escena.
- **Sonido** (RF8, Web Audio sintetizado): cascabeles cuando un regalo pasa a `Wrapped`/`Opened`, golpe cuando
  pasa a uno de los de 💥. Solo si Sound está encendido (el navegador no deja sonar hasta el primer clic en la página).
- Dentro de cada saco, los regalos se ordenan por dueño (D8: "pilas por controlador dueño").

**Tipos nuevos o que cambian:**

```ts
// src/front/SantacrashConfig.ts — CAMBIA (vacío en el esqueleto)
export interface ISantacrashConfig {
    snow: boolean
    motion: boolean          // Animation
    sound: boolean           // apagado por defecto (RF8)
}

// src/front/SantacrashData.ts — CAMBIA: se van `messages` y `paused` del esqueleto
export interface ISantacrashData {
    started: boolean
    presents: Map<string, IPresent>   // clave 'namespace/name'
    onlyBroken: boolean               // RF6
    selected?: string                 // clave del regalo con el panel abierto
    detail?: IPresentDetail           // la última respuesta a Detail (RF4)
}

// src/front/scene/SceneTypes.ts — NUEVO: dónde se pintó cada regalo en el último fotograma, para el ratón
export interface IPresentHit {
    x: number
    y: number
    w: number
    h: number
    present: IPresent
}
```

La escena gana `presentAt(x, y): IPresent | undefined`. Los contadores salen de dos funciones
(`isCrashed(state)`, `isDelivered(state)`), sin tipo.

## 4. Diario

### 2026-12-19 — arranque

- Scaffolder con id `santacrash` (primero se generó como `santa-crash`; se regeneró para que el id coincida
  con el repo `jfvilas/santacrash`). Versión 0.1.0.
- PRD validado por el usuario; el orden lo fija él: **se empieza por el arte final** (fondo, trineo, Papá Noel,
  renos) → S1.

### 2026-12-19 — S1, primera pasada del arte

- Tipos de §3.1 validados por el usuario.
- `src/front/scene/`: `SceneTypes.ts`, `Background.ts` (cielo con aurora, estrellas, luna, montañas con nieve,
  colinas con pinos, pueblo con ventanas encendidas, humo de chimeneas, iglesia, nieve delante), `Scene.ts`
  (composición, estados del trineo, riendas, humo, nariz de Rudolph, estrellitas, "Ho ho ho!") y `art/`
  (`Sleigh.ts` en dos capas, `Santa.ts` con 4 poses, `Reindeer.ts` con galope de 4 fotogramas y tumbado).
- Funciones de arte sin tipos nuevos; `sleighInteriorSvg()` se añade a `sleighSvg(crashed)` porque el trineo va
  en dos capas (lo que lleva dentro se pinta entre ambas).
- `preview/` (no se publica): `npm run preview` + `npm run shot [w] [h] [zoom]` → `preview/out/shots/*.png`.
- Typecheck limpio. Arte de S1 validado por el usuario.

### 2026-12-19 — S2, los regalos

- Ajustes D13, D7 y §5.1 y tipos de §3.2 validados por el usuario. `EPresentState` e `IPresent` en
  `src/common/SantacrashTypes.ts`; `ISack` y `ISceneState.presents` en `SceneTypes.ts`.
- `art/Present.ts`: los 10 estados, 6 papeles (por dueño, `paperOf`), parches por reinicio (hasta 3).
  `art/Cargo.ts`: saco, vagón (verde, para distinguirlo del trineo) y elfo. Como el trineo, el vagón va en dos capas:
  `wagonInteriorSvg()` + `wagonSvg(crashed)` (el PLAN decía `wagonSvg()`; el estrellado lleva el patín roto).
- `Scene.ts`: `buildSacks` (un saco por namespace, D13 con fusión en `+N namespaces` de los que no tienen rotos),
  montón de abajo arriba con los rotos encima (D7 ajustado: sanos que no caben → `+N` en la etiqueta), etiqueta en el
  costado (borde rojo si el saco lleva un roto), elfo si hay `Wrapping`, Terminating parpadea, lazos sueltos y cajas
  vacías se mueven, y el `CrashLoopBackOff` en bucle de 4,4 s: tiembla, cae, se estrella (destello), humea en la nieve
  mientras el paisaje pasa, y vuelve a subir a su sitio.
- Regalo de 34 unidades: caben 9 en el trineo (4+3+2) y 12 en un vagón (5+4+3). Fallo visto en las capturas y
  corregido: `floor(136·s / 34·s)` daba 3 columnas por redondeo y el montón salía en torre.
- Previsualización: `?ns=&pods=&broken=&bad=` y `?gallery=1`.
- Arte de S2 validado por el usuario.

### 2026-12-19 — S3, el back

- Diseño y tipos de §3.3 validados por el usuario. `ISantacrashClusterInfo` usa `IProviderHandle` e
  `IProviderSubscriber` de `kwirth-common-back` en vez de tipos propios (verificado que la versión instalada los
  exporta).
- `src/back/classify.ts`: `classifyPod`, `reasonOf`, `restartsOf`, `ownerOf`, `isoOf`, `toPresent`, `samePresent`,
  `containersOf`, `eventsOf`. `src/back/index.ts`: el canal según el diseño (`cluster: true`, `events` con la
  primera instancia y baja con la última, `removeConnection` y `cleanup()`, lectura compartida por namespace,
  `containsAsset` real, `Detail` solo de pods de la instancia).
- El detalle lee el pod con `listNamespacedPod` + `fieldSelector`, para no ampliar el `Pick` validado con
  `readNamespacedPod`.
- `@kubernetes/client-node` y `c8` como devDependencies (solo tipos: `dist/back.js` no lleva client-node, 18 KB).
- `tests/back.test.ts`: **51 tests, todos verdes**. Cobertura (c8): `classify.ts` 100 % de líneas y 91,8 % de ramas;
  `index.ts` 91 % de líneas (lo no cubierto: los métodos vacíos del contrato, `refreshConnection`/`updateConnection`).
- El front del esqueleto leía `text`: `processChannelMessage` queda neutro hasta S4.
- `npm run build` limpio (typecheck + front + back).
- Mejora posible, no hecha: al arrancar con vista namespace llega un mensaje por pod (uno por `addObject`); se
  podrían agrupar. Se mira en S4 con datos reales si hace falta.

### 2026-12-19 — S4, el front vivo (escrito; falta verlo en Kwirth)

- D14, el diseño de la pestaña y los tipos de §3.4 validados por el usuario.
- `Presents.ts`: D14 (`isDelivered`, `isCrashed`), `STATE_TEXT`, `countsOf`, `ageOf`, `sceneStateOf` (la salud,
  siempre de todos los pods; con Only broken solo se pintan los rotos). `Detail.ts`: `requestDetail`.
  `Sound.ts`: cascabeles y golpe sintetizados, como mucho uno cada 0,6 s, y la primera carga en silencio.
- Escena: `IPresentHit` por regalo pintado (también los que caen) y `presentAt(x, y)`; transiciones con dos `Map`
  (`since`, `ghosts`): pop de 0,4 s al llegar, fundido de 1 s al irse, solo con la animación encendida; dentro del
  saco, por dueño y nombre (D8). El `presentAt` privado que pintaba pasa a llamarse `drawPresent`.
- Canal: `webSocket: true` (para pedir `Detail`), `notifier`/`notifications` (las señales de error del back se
  notifican); el panel abierto vuelve a pedir el detalle cuando su regalo cambia de estado.
- Pestaña: contador + Only broken arriba, escena a todo el alto, tooltip que sigue al ratón, panel derecho con
  listas de contenedores y eventos. Settings: Snow / Animation / Sound, contenido fijo, `ml: 0`.
- Tests: `tests/front.test.ts` (D14, contador, salud, edad, orden por dueño, el canal alimentado con mensajes del
  back). El runner toma el stub de librerías de UI de `metrics` (MUI en node pide `@emotion`, que el plugin no
  tiene). **84 tests, todos verdes**; la lógica del front sin canvas al 100 % de líneas.
- Preview: `hits=1` tiñe lo que contesta `presentAt`; capturas `hits-flying` y `hits-crashed`: las cajas caen sobre
  los regalos, también con los vagones girados y con los caídos en la nieve.
- Pendiente: verlo en un Kwirth con pods de verdad (tooltip, panel, Only broken, transiciones, sonido, settings).

### 2026-12-19 — S4 en el dev (k3d, `kwirth-dev.json`)

- Pods de prueba en `santacrash-qa`, uno por estado (Running ×3, CrashLoop, ImagePull, OOM, Pending, not ready,
  ConfigError, Job completado, Job fallido); guion de Playwright contra `localhost:3000`.
- **Visto bien:** contador (4 / 5 / 2, lo que da D14), salud 55 % → trineo humeando, regalo en CrashLoop cayendo,
  elfo con el Pending, `+2` en la etiqueta; tooltip en los 9 regalos pintados con estado, motivo, reinicios y edad;
  panel con contenedores y eventos (Warning en rojo); Only broken; borrar un pod actualiza el contador al momento.
- **Fallos encontrados y arreglados:**
  - `Redeem` no está en el barrel de iconos del core → llegaba `undefined` y tiraba la pestaña. Icono propio
    (adelantado de S5): regalo rojo con lazo dorado en `src/front/icons.tsx` y en el `icon` del `package.json`.
  - `Detail` sin `accessKey` → el core lo rechazaba («No access key received»). Validado con el usuario:
    `accessKey: string` en `ISantacrashMessage` y `accessString: true` en el canal.
  - El clic recalculaba el regalo bajo el ratón y, con el balanceo del trineo, en el borde podía no dar con
    ninguno aunque el tooltip lo enseñara: ahora cuenta el del tooltip si no hay otro.
- **Settings con el canal en marcha** (decidido con el usuario): `requirements.settings` NO añade nada al menú
  de la pestaña del core (ese menú no admite entradas de plugin). Menú `⋮` propio en la barra con **Settings**
  (engranaje), que abre el mismo diálogo (`SantacrashSettingsDialog`, compartido con el setup de Start) y se
  aplica al momento sin parar el canal.
- Del core, no tocado: el menú de la pestaña habilita Pause para cualquier canal (no mira `pauseable`).
- Sin comprobar: el sonido (el Chromium de pruebas no tiene audio) y el pop / fundido en movimiento.

### 2026-12-19 — S4, peticiones del usuario sobre el dev

- **Leyenda** (elegida: los 10 estados, con cuántos hay): `SantacrashLegend.tsx` bajo la escena, agrupada como el
  contador (🎁 / ⏳ / 💥), el dibujo de cada estado (`presentSvg`), su nombre (`STATE_TEXT`) y el número; los que
  están a 0, atenuados. Centrada, y cada regalo centrado en altura con su texto.
- **Énfasis de los crashed** (elegido: halo + «!»): un halo rojo que late detrás del regalo y un globito rojo con
  «!» que bota encima, pintado al final del fotograma para que no lo tape nada; también en los que caen.
- **Pantalla completa**: `ChannelAppBar` de common-front (fuera de la caja que mide la altura) con la hamburguesa;
  el `⋮` de la pestaña pasa a un `Drawer` a la izquierda (el patrón de wordmaster; el drawer NO es parte de
  `ChannelAppBar`), con «Santa Crash vX · Kwirth vY» al pie (`version` de `package.json`, `resolveJsonModule`).
- Pods de prueba: `santacrash-qa` reducido a 5 (web, crashloop, badimage, oom, done) y un pod en Error
  (`santacrash-error`, etiqueta `santacrash-qa=true`) en `kwirth-test`.

### 2026-12-19 — S5, la carta a Santa (petición del usuario)

- El detalle del regalo (RF4) deja de ser un panel lateral: es una **carta en pergamino** desplegada
  encima de la escena, que sigue animándose detrás, oscurecida (`SantacrashLetter.tsx`). Se cierra con su
  X o con un clic fuera.
- Contenido: "To: Santa Claus · Lapland, North Pole", "From: pod (namespace) · owner", "Dear Santa,", una
  frase por estado (D14) más el `reason`, sus contenedores, sus eventos con su edad (los Warning en rojo)
  y "Yours, pod". Tamaño fijo: no salta cuando llega el detalle. Sin tipos nuevos.
- Letra manuscrita del sistema (`Segoe Script` en Windows, `Bradley Hand` en Mac); en Linux sin ninguna
  cae a la `cursive` genérica.
- e2e: la prueba del clic lee la carta y la cierra con su X; otra la cierra con un clic fuera.
  `findPresent` barre solo la franja del trineo, con un presupuesto de 60 s: el barrido por todo el
  lienzo agotaba los 120 s del test. **12/12 en verde (2,2 min).** Unitarios: 84/84.

### 2026-12-20 — S5, cierre y 0.1.0

- README final (qué es, cuándo usarlo, instalación, uso, estados, trineo, acciones de la pestaña, tabla de
  Settings con ejemplo, permisos, licencia). El build lo copia a `dist/` y pone `license` en `dist/package.json`.
- Licencia MIT, sin código de terceros (las `@kwirthmagnify/kwirth-common*` que se empaquetan son ISC).
- Métricas en `docs/qa/test-metrics-history.md` con sus dos PNG: harness 84, cobertura 51,92 / 89,71 / 38,79 %,
  e2e 1 spec / 12 casos. QA manual de 11 pasos validado por el usuario.
- Retirado de `back/kwirth-dev.json`: el dev lo usa instalado desde el marketplace.
- Publicado `@jfvilas/kwirth-plugin-santacrash@0.1.0`, tag `plugin/santacrash@0.1.0`, entrada en el
  `manifest.json` y fila en el README de `jfvilas/kwirth`.

## 5. Backlog

- v0.2: nodos como renos (PRD A4), tamaño del regalo por `requests` (D6), acciones (A1).
