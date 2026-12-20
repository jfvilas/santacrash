# Santa Crash — a channel plugin for Kwirth

Your Kubernetes pods as **presents on Santa's sleigh**, flying over a snowy village at night, inside a
[Kwirth](https://kwirthmagnify.dev) tab. Healthy pods are neatly wrapped gifts; failing ones break, burst, come
out empty or **fall off the sleigh and crash into the snow**. The sleigh flies high while the cargo is fine,
starts smoking when it breaks, and crashes into the snow when most of it is broken. Hover a present to know
which pod it is; click it and the pod **writes a letter to Santa** telling what happened to it.

![The sleigh with its load](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/scene.png)

- Kwirth: https://kwirthmagnify.dev — source at https://github.com/kwirthmagnify/kwirth
- Plugin source: https://github.com/jfvilas/santacrash
- License: MIT. All the art (night sky, village, sleigh, Santa, reindeer and the ten kinds of present) is
  original, drawn in SVG and painted on a canvas: no image files, no third-party assets.

## What it is

A **read-only status board** for the pods you select, made to be seen from across the room: a team TV in
December, a Kwirth demo, or any time a broken present is easier to spot than a red row. It never changes
anything in the cluster.

| Kubernetes | Santa Crash |
|---|---|
| The pods you select in Kwirth | The presents on the sleigh, one per pod |
| A namespace | A sack (a wagon of the sleigh), with the namespace on its label |
| The pod's owner (Deployment, Job…) | Presents of the same owner travel together |
| The share of healthy pods | How high the sleigh flies, and whether it smokes or crashes |
| Restarts | Tape patches on the box |
| A pod that appears / goes away | A present that pops onto the sleigh / fades out |

| Pod state | Present | Legend text |
|---|---|---|
| Running and Ready | Wrapped, bow tied | Running |
| Succeeded | Opened: delivered | Completed |
| Pending / ContainerCreating | Half wrapped | Pending |
| Running, not Ready | Bow untied | Running, not ready |
| Terminating | Fading away | Terminating |
| CrashLoopBackOff | Falls off the sleigh and crashes | CrashLoopBackOff |
| Error / Failed | Broken box | Failed |
| OOMKilled | Burst box | Out of memory |
| ImagePullBackOff / ErrImagePull | Empty box | Image cannot be pulled |
| Unknown | Coal | Unknown |

The first three groups are counted as 🎁 **Delivered** (running, completed), ⏳ **Wrapping** (pending, not ready,
terminating) and 💥 **Crashed** (the last five rows). Crashed presents pulse with a red halo and a red "!" badge,
so they are found at a glance. A pod in a crash loop shows as *Failed* for the moments between two crashes, and
as *CrashLoopBackOff* while Kubernetes waits to restart it.

| Healthy pods | The sleigh |
|---|---|
| 95 % or more | Flies high, and Santa laughs "Ho ho ho!" now and then |
| 80 % to 95 % | A bit lower, and Santa looks back at the cargo |
| 50 % to 80 % | Loses altitude, smoking, with a scared Santa |
| Under 50 % | Crashes into the snow, until the pods recover |

Rudolph's nose glows steadily while every pod is fine, and blinks when some fail.

## Using it

Open a new tab, pick the cluster and the namespaces, groups or pods to watch, choose the **santacrash**
channel and press **ADD**, as with any other Kwirth channel. Then press **Start** in the tab's menu: the
settings dialog opens, and with **OK** the sleigh takes off.

| Kwirth | Santa Crash |
|---|---|
| Start | Opens the settings, then reads the selected pods and follows them live |
| Stop | Lands the sleigh: back to the not-started screen |

Everything is live: pods that appear, go away or change state are animated on the sleigh without reloading.

**In the tab:**

- **The counter** (top left): `🎁 Delivered · 💥 Crashed · ⏳ Wrapping`, over every selected pod.
- **Hover** a present: a tooltip with the pod, its namespace and owner, its state in words and the reason
  Kubernetes gives, its restarts and its age.
- **Click** a present: the pod's letter to Santa (below).
- **Only broken**: the healthy presents leave the sleigh, so only the ones that need attention are left. The
  counter and the legend still count every pod.
- **The legend** (bottom): the ten states, with how many pods are in each one; the empty ones are greyed out.
- **⋮ → Settings**: the same settings, while the channel goes on.
- **Full screen** (Ctrl+Shift+Enter): Kwirth's bar with the channel's name and the cluster, and a menu button
  that opens a drawer with Settings and the Santa Crash and Kwirth versions.

When a sack has more healthy presents than fit, the extra ones are counted on its label (`+3`). Crashed
presents are never grouped: they are always on the sleigh.

### The letter to Santa

Clicking a present unrolls a parchment over the scene, which goes on moving behind it, darkened. The pod writes
to *Santa Claus · Lapland, North Pole*, signs with its name, and tells:

- **its state, in one sentence**: *"I ran out of memory and burst (2 restarts)"*, *"My box is empty: my image
  cannot be pulled"*, *"I keep falling off the sleigh: I've crashed 5 times"*…
- **its containers**: state, reason, exit code, whether it is ready, and its restarts;
- **what happened lately**: its latest Kubernetes events with their age, the warnings in red.

Close it with its X or with a click outside it.

![The letter to Santa](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/letter.png)

### Settings

| Field | Default | What it does |
|---|---|---|
| **Snow** | on | Falling snow over the scene |
| **Animation** | on | The sleigh flies, bobs and moves over the village; presents pop in and fade out. Off: a still picture, which is also what you get when the browser asks for reduced motion |
| **Sound** | off | A jingle when a present gets delivered and a thud when one crashes, at low volume and at most one sound every 0.6 s |

For a wall screen: Snow on, Animation off, Sound off.

## Installing it in Kwirth

Santa Crash is published on npmjs as `@jfvilas/kwirth-plugin-santacrash` and listed in the jfvilas
marketplace. If your Kwirth does not list it yet, add it as a marketplace with this manifest URL:

```
https://raw.githubusercontent.com/jfvilas/kwirth/master/manifest.json
```

Then install `santacrash` from the plugin manager. No restart is needed. It depends on no other extension: it
reads the pods' changes and their events through Kwirth's own `events` provider.

## Permissions

Santa Crash shows the pods Kwirth resolves from your selection and your access key, as every Kwirth channel
does: a key that reaches only some namespaces or pods shows only those. It reads pods and their events, and sends
no command that changes anything in the cluster.

## Technical details

- **The state is decided in the back end.** The back classifies every pod into one of the ten states (a pure
  function, with unit tests over the whole table) and sends the front the state already decided, so every tab
  shows the same thing. The details of a pod (containers and events) are asked for only when you click it.
- **Canvas 2D.** The SVG art is rasterized once and painted every frame; hit areas follow each present, even
  while it bobs or falls. The front bundle is around 110 KB unminified.
- **Sound without files.** The jingle and the thud are synthesized with Web Audio, and the browser plays them
  only after a click in the page, as browsers require.

Known limitations: the letter's handwriting is a font of the system (Segoe Script on Windows, Bradley Hand on
macOS); on Linux, without one, it falls back to a plain font. Nodes are not drawn yet (reindeer as nodes is on
the list), and there are no actions on the pods.

## Screenshots

Hovering a broken present, with the sleigh losing altitude and smoking:

![Tooltip](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/tooltip.png)

Only broken:

![Only broken](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/only-broken.png)

The settings:

![Settings](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/settings.png)

Full screen, with Kwirth's bar:

![Full screen](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/fullscreen.png)

And its drawer:

![Drawer](https://raw.githubusercontent.com/jfvilas/santacrash/master/docs/screenshots/drawer.png)

## Building

```
npm install
npm run build      # typecheck + dist/
npm run watch      # fast rebuild without typecheck
npm test           # unit tests; COVERAGE=1 npm test for c8 coverage
npm run preview    # the scene alone, in a browser page, with made-up pods
```

The e2e (`e2e/`, Playwright) runs against a live Kwirth with its own `.creds.json`; it creates the
`santacrash-e2e` namespace with its test pods and deletes it at the end. `tests/zz-readme.spec.ts` takes the
screenshots of this README.
