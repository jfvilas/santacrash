# Santa Crash

A [Kwirth](https://kwirthmagnify.dev) channel plugin that shows the state of your Kubernetes pods as **presents on
Santa's sleigh**, flying through a snowy night. Healthy pods are neatly wrapped gifts; failing ones are broken,
burst, half-wrapped or **fall off the sleigh and crash into the snow**. The sleigh flies high when the cluster is
healthy, starts smoking when its cargo breaks, and crashes into the snow when most of it is broken.

Read-only: it watches pods, it never changes them.

## When to use it

- On the team's TV in December: a broken present is easier to spot from across the room than a red row.
- In a Kwirth demo, to show live pod states in a way nobody forgets.
- As a light, festive status board for a namespace or an application you care about.

It is not a replacement for a real monitoring view: for metrics, logs or alerts, use the other Kwirth channels.

## Install

Add the jfvilas marketplace to Kwirth and install **Santa Crash** from the plugin manager:

```
https://raw.githubusercontent.com/jfvilas/kwirth/master/manifest.json
```

Package: `@jfvilas/kwirth-plugin-santacrash`. No Kwirth restart is needed.

## Usage

1. Open a new tab and select the cluster, then namespaces, groups (controllers) or pods, as with any other Kwirth
   channel. Choose the **santacrash** channel and press **ADD**.
2. Press **Start** in the tab: the settings dialog opens; press **OK** and the sleigh takes off.
3. Every selected pod is a present. Each namespace is a sack (or a wagon) with its name on a label.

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

Restarts show as tape patches on the box. Crashed presents (the last five rows) pulse with a red halo and a "!"
badge.

**The sleigh** follows the share of healthy pods in the selection:

| Healthy pods | Sleigh |
|---|---|
| 95 % or more | Flies high: "Ho ho ho!" |
| 80 % to 95 % | A bit lower, Santa looks back |
| 50 % to 80 % | Loses altitude, smoking |
| Under 50 % | Crashes into the snow, until it recovers |

**What you can do in the tab**

- **Counter** (top left): `🎁 Delivered · 💥 Crashed · ⏳ Wrapping`, over every selected pod.
- **Hover** a present: a tooltip with the pod, its namespace and owner, its state in words, the reason,
  restarts and age.
- **Click** a present: the pod writes **a letter to Santa**, unrolled on a parchment over the scene. It names
  the pod and its namespace, tells its state in one sentence, lists its containers (state, reason, exit code,
  ready, restarts) and its latest events with their age (warnings in red). Close it with its X or with a click
  outside it.
- **Only broken**: hides the healthy presents; the counter and the legend still count every pod.
- **Legend** (bottom): the ten states, with how many pods are in each one.
- **⋮ → Settings** changes the settings while the channel runs. In full screen, the Kwirth bar shows a menu
  button that opens a drawer with the same Settings entry and the Santa Crash and Kwirth versions.

When a sack has more healthy presents than fit, the extra ones are counted on its label (`+N`). Broken presents
are never grouped: they are always drawn.

Changes are live: pods that appear pop onto the sleigh, pods that go away fade out, and state changes are
animated, with no reload.

## Settings

| Field | Default | What it does |
|---|---|---|
| Snow | on | Falling snow over the scene |
| Animation | on | The sleigh flies, bobs and scrolls; presents pop in and fade out. Off: a still picture, which is also used when the browser asks for reduced motion |
| Sound | off | A jingle when a present gets delivered, a thud when one crashes (low volume, at most one sound every 0.6 s) |

Example: for a wall screen with no sound and less movement, use Snow **on**, Animation **off**, Sound **off**.

## Permissions

The channel needs read access to the selected pods and their events, through the usual Kwirth access keys. It
sends no command that changes anything in the cluster.

## License

MIT
