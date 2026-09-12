# Motion and 3D

Four animation libraries ship in this app. That is more than most sites need,
and it only stays maintainable because each one owns a lane and none of them
reach into another's. **Before adding an animation, find its lane below.** If a
change would have two libraries driving the same property on the same element,
it is in the wrong lane.

| Library                | Owns                                                        | Never used for                       |
| ---------------------- | ----------------------------------------------------------- | ------------------------------------ |
| **Three.js** (+ R3F)   | Everything inside a `<canvas>`: geometry, materials, camera | DOM elements                          |
| **GSAP + ScrollTrigger** | Scroll. All of it — progress, pinning, scroll reveals      | Mount/unmount, anything in the canvas |
| **Motion**             | React subtrees entering and leaving (route transitions)      | Scroll-driven anything                |
| **anime.js**           | Discrete UI micro-interactions, not tied to scroll or route  | Scroll, 3D, route transitions         |

**There is exactly one scroll system.** GSAP's ScrollTrigger is it. A second
library observing scroll fights it for the same events and produces jitter that
is very hard to trace back.

## Where each one lives

- Three.js — `src/components/three/*`
- GSAP — `src/components/motion/stagger-reveal.tsx`, `src/components/motion/services-rail.tsx`,
  `src/components/motion/pointer-ring.tsx`, `src/components/three/cinematic-hero-canvas.tsx`
  (drives scroll progress *into* the canvas; it does not touch the scene itself)
- Motion — `src/components/motion/route-transition.tsx`, mounted by `src/app/(frontend)/[locale]/template.tsx`
- anime.js — `src/components/motion/drag-hint.tsx`

## Sticky scenes

The four scenes on the home page — services, work, craft, closing — are all the
same mechanism, and it lives in `use-sticky-scene.ts` with its markup half in
`scene-shell.tsx`. A tall track with a one-viewport `position: sticky` panel
inside it; the track's height is the scroll budget; ScrollTrigger reads progress
and scrubs a timeline. Build a new scene by supplying a `build` callback, not by
writing another scroll mechanism.

Three things about it are load-bearing and each cost real debugging:

1. **Never ScrollTrigger's `pin`.** A pin holds a section by translating it every
   frame to cancel the scroll, and under a scrub that correction always lags —
   the section visibly shakes. Sticky is held by the compositor. Pinning is also
   broken outright here by the transform the route transition leaves on every
   page wrapper, which makes `position: fixed` resolve against it.
2. **Size the track before creating the trigger.** `onRefreshInit` does not run
   for the refresh ScrollTrigger performs while it is being created, so on its
   own the track keeps its natural one-viewport height and the whole scene plays
   out in no scroll distance at all.
3. **Animate the content, never the sticky panel.** A transform on the sticky
   element can disturb the browser's hold on it. `SceneShell` marks the inner
   wrapper `data-scene-content` for exactly this.

A scene's panel clips to one viewport, so its content has to fit one viewport at
every width. That is a composition constraint, not a styling detail: the work
scene deals into two columns on a phone rather than one because a single column
of four cards is four cards where only the first is visible.

## Rules that are not negotiable

1. **Reduced motion is a hard gate, not a softener.** Every effect checks
   `usePrefersReducedMotion()` (or Motion's `useReducedMotion`) and renders a
   still, complete composition. The hero canvas is the one exception: the range
   is the page's subject, so it mounts and holds a single frame rather than
   leaving an empty hero.
2. **Scope and revert GSAP.** Every GSAP effect runs inside `gsap.context()` and
   reverts on unmount, or the tween outlives the component and strands inline
   styles on a recycled node.
3. **Never animate from a hidden state without a fallback.** A `from()` tween
   that fails to run leaves content invisible. `KineticText` uses a CSS keyframe
   for exactly this reason — read the comment there before changing it.
4. **Scroll progress reaches the canvas through a ref, never state.** Writing
   scroll position into React state re-renders the tree every frame. See
   `cinematic-hero-canvas.tsx`.

## 3D specifics

The hero carries two models: the range, `public/models/mountain/scene.gltf`,
and the black hole that rises behind it, `public/models/blackhole/scene.gltf`.
Adding a third is a design decision, not a detail — the concept is one scene,
not a gallery.

- Both are plain **glTF**, loaded with `GLTFLoader`. No Draco decoder, no
  `@react-three/drei`.
- **The scene is blocked out, not fitted.** The camera, both models and the lens
  come from `hero-section.blend`, and the numbers live in `hero-phases.ts`. The
  models load at their own units and are placed; nothing sizes itself against the
  viewport. Only the vertical field of view is derived, from a fixed horizontal
  one, so a taller viewport shows more sky instead of a different shot.
- Those numbers are **not** the ones Blender's object panel shows. Its glTF
  importer turns and offsets mesh data per file, so the panel's transform only
  means something next to Blender's own copy of the mesh. They were taken by
  exporting the scene back to glTF and fitting each model's geometry onto the
  result — the range by its bounding box, the disc by its ring's plane, centre
  and radius. `hero-phases.ts` carries the full note.
- The black hole ships as `KHR_materials_pbrSpecularGlossiness`, which three
  dropped: its materials are rewritten to metallic-roughness in the file itself.
  Its textures are regraded into the site palette in the shader — brightness
  kept, hue replaced by a ramp from black through the accents to white
  (`gradeToPalette` in `theme-colors.ts`) — and the accretion *emits* the graded
  result, because nothing in the scene lights an object a metre and a half out.
  The range keeps the model's own colours and lighting; only a third of the
  stars take the accent. It also spins about its ring plane's own normal, which is 22 degrees off
  any cardinal axis; spinning it about local Y tips the disc edge-on.
- Both textures ship at source resolution, the range's at 8192px. That is ~270MB
  of texture memory: if a device ever loses the WebGL context here, the range's
  base colour is the first thing to downsample.
- The pointer turns the camera, never the models — someone standing on the slope
  looking around, not a model on a turntable.
- **The headline hangs in the world, not on the lens.** It stays DOM behind the
  canvas, but the scene projects an invisible anchor point every frame and the
  copy layer is offset by however far it moved, so looking around shifts the copy
  exactly as much as it shifts the ridge behind it. Two writers touch that
  transform — the scroll and the camera — and both go through one function in
  `cinematic-hero-canvas.tsx`; setting `transform` from either alone wipes the
  other out. Under reduced motion the anchor is not passed at all.
- The copy sits high in the frame and a little left of centre, because the ridge
  crosses the lower half and climbs to the right. That offset is `pr`, physical
  and not logical: the scene does not mirror in RTL, so the rock is on the right
  in both reading directions.
- Lighting is three lights in `cinematic-scene.tsx`: moonlight for the snow, the
  site accent as the hemisphere's ground bounce, and a low accent rim from the
  direction the disc climbs. The palette reaches the rock without the scene
  turning violet. drei's `Environment` presets are not an option — they fetch an
  HDR from a third-party CDN the CSP blocks.
- The starfield is a point shell centred on the camera, drifting slowly with a
  shallow breath across the whole field. Per-star twinkle needs a shader and at
  this size nobody could tell.
- Attribution is CC-BY and therefore mandatory: `src/lib/model-credits.ts`
  renders it in the footer.
- The CSP must keep `blob:` and `data:` in `connect-src`; `ImageBitmapLoader`
  reads textures back over `fetch`, and without it the range renders untextured
  white and only logs a warning. `e2e/three.spec.ts` guards this.

## Scroll behaviour

`ScrollNormalise` in the public layout sets three things once, and only on a
touch device under full motion:

- **`normalizeScroll`** moves touch scrolling onto the frame loop the animations
  run on. Native touch scroll reports position late and in jumps, so a fast
  flick used to advance a pinned timeline in a few big steps - the scene was
  skipped rather than played.
- **`ignoreMobileResize`** keeps the measurements taken on the way in, so the
  address bar appearing mid-scroll does not re-measure every `svh` and jump.
- **`limitCallbacks`** holds trigger callbacks to the boundaries they describe.

Wheel and pointer are left to the browser: the site uses CSS scroll snapping,
and taking the wheel away takes the snap with it.

Every scrubbed timeline uses a *number*, not `true` - a raw scrub follows a
flick's single jump exactly, a smoothed one plays the distance it covers.

## Ported Framer components

Four components on this site were designed as Framer modules and are **ported,
not imported**. A Framer code component imports the `framer` runtime and pulls
its dependencies from `framerusercontent.com` at import time; the runtime does
not exist outside Framer, and the site's CSP does not load third-party script.
Each port keeps the original's constants - they are copied, not re-tuned.

- `motion/particle-text.tsx` - **ParticleText** and **ParticleTextFlow**. A
  heading inside a pinned scene cannot use a ScrollTrigger of its own: it is
  sticky, so its box stops moving with the page and the trigger fires against a
  scroll position the reader never sees. Those headings pass `driven` and the
  scene dispatches `particle-gather` / `particle-dissolve` from its own
  timeline; a `.call()` in a scrubbed timeline fires in both directions, so
  scrolling back up puts the words together again. The
  first gathers a heading out of a scattered cloud and blows it apart again as
  the section leaves; the second lets the pointer shove the hero headline's
  points around against a spring. The real text stays in the DOM in both, and
  `ParticleText` hands back to it the moment the letters are whole, so body copy
  is only ever a dot screen mid-transition.
- `ui/liquid-loader.tsx` - the loading ring. One liquid stroke morphing between
  three paths under an animated gradient, with a goo filter and a magnetic
  follow. The original's WebGL noise aura is a blurred radial gradient here: a
  second GL context for a soft blob is not a trade this page can make.
- `interactive/expanded-card.tsx`, `interactive/flow-paths.tsx` and
  `interactive/follow-eyes.tsx` - the three reading sections' interactions, from
  the marketplace's Expanded Card, Animated Flow Paths and Follow Eyes. Framer
  springs are ported as the equivalent cubic easing, because CSS cannot run a
  spring and a JavaScript one for a card that opens is not worth a frame loop.
  The flow diagram becomes a numbered list below `sm`: it scales with its box,
  and at 390px its labels would be five pixels tall.
- `ui/liquid-glass.tsx` - the refracting pane behind the mobile bottom bar. A
  displacement map is generated from the element's own rounded-rectangle SDF and
  the backdrop is pushed along its normals, so the rim bends the page and the
  middle stays clear. `backdrop-filter: url()` is Chromium-only; elsewhere the
  same pane falls back to blur, saturate and brightness with the same numbers.
  The mobile menu (`layout/nav/menu-sheet.tsx`) is the same pane with the same
  numbers. Its trigger is the bare **HamburgerMenu** icon (`ui/hamburger-icon.tsx`),
  kept above the overlay so it is seen folding into the cross that closes it.

