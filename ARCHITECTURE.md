# PlanetHunt

**Status — Phase 1 implemented in Three.js.** See [README](README.md) for local startup and verification. Physical tablet performance and child play testing remain open. The two-system prototype below is future work.

## Phase 1 · Explore Earth

**Goal** — A curious three-year-old can spin Earth, find the night side, hear a real planetary fact and get back to the starting view independently. Keep the controls simple and the science interesting. No reading, precise targeting or two-finger gesture is required to succeed.

**First minute** — Open directly on a slowly turning Earth, framed with a bright ocean, a sliver of night and room around the globe. Drag to look around. Tap the speaker to hear a short fact. Tap the magnifying glass for a discovery prompt. The child can keep exploring without answering. A globe-shaped reset button always restores the opening view.

### Interaction and learning

| Action | Design | Check |
| --- | --- | --- |
| Explore | One finger drags anywhere on the sky or globe to orbit. Pause idle rotation during interaction. Disable panning, limit tilt and keep Earth centered. | A fast swipe cannot lose Earth or turn the camera upside down. |
| Zoom | Large + and − buttons change distance in bounded steps. Pinch and mouse wheel are optional shortcuts. | A pinch ending on a button cannot activate it. Zoom never enters the surface or exits to a map. |
| Reset | One tap returns to a familiar sunlit view at the original distance. | Works during a gesture or prompt without opening a menu. |
| Hear a fact | Each speaker tap plays one short English fact with a caption and a matching visual cue. A tap during speech replays it. Offer mute and stop previous playback before starting another clip. | Silence until the first user action. Rapid taps never stack voices. Captions remain available on mute. |
| Discover | A magnifying glass offers one optional spoken challenge, “Can you find the city lights?” Cue a gentle glow when the night side comes into view. | Detect a visible illuminated area near the center, allowing broad aim. No timer, wrong answer or locked controls. Offer a hint or guided turn on request. |

Use spaced icon buttons with at least 56 CSS px touch areas, accessible names and clear press feedback. Keep them clear of the globe and device safe areas. Test a child-sized reach in both orientations, with landscape as the primary layout. Keep diagnostics out of the play interface.

**Learning scope** — Three locally stored voice clips for Earth facts plus one guided discovery with its own prompt and feedback. Each fact pairs a caption and visual cue with a recorded line. The science follows [NASA Earth facts](https://science.nasa.gov/earth/facts/). The cue ID in the Earth data determines the WAV filename. No microphone, cloud speech service or child account. More quizzes, tracking, rewards and a separate statistics screen can wait.

### Visual direction · Cinematic realism

Use recognizable Earth geography, restrained surface relief, blue atmospheric scattering, ocean glints, softly drifting clouds, a gradual day/night transition and city lights on the dark side. Frame the scene with a distant Sun, a layered star field and a subtle Milky Way. Make the lighting dramatic without washing out Earth or hiding the night side. Use a shared light direction across all layers. Disable camera shake and flashing effects. Honor reduced motion by stopping idle rotation and shortening transitions.

### Local development and device targets

- **Stack** — VS Code, npm, Vite, strict TypeScript, Three.js WebGLRenderer with WebGL 2, GLSL shaders and an HTML/CSS overlay. Start with [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html) wrapped by the orbit controller. Keep UI separate from the render loop. Use Vitest for logic, ESLint and Prettier for consistency.
- **Local workflow** — After approval, create the project in this folder. Keep textures, narration and credits local. Use npm run dev for desktop work, a private Wi-Fi dev server for device checks and npm run build for a production test. No public deployment. A standalone offline install and app-store packaging are later decisions. The PC must serve the local build during tablet testing.
- **Samsung Galaxy Tab A9+** — Test in Chrome. Start with standard quality. Measure before increasing resolution.
- **Amazon Fire HD** — Test in Silk on the actual device. Model and generation are unknown. Start conservatively. Check WebGL 2 context creation, shader compilation, texture limits, audio playback and touch before promising support. If WebGL 2 is unavailable, show a clear compatibility message and record the device/browser details for a fallback decision.
- **Performance** — Aim for sustained 30 fps on each supported tablet and 60 fps on the development PC. Start with a 2K Earth color map and a 1K fallback, capped pixel ratio and adjustable render scale. Reduce surface detail and background effects before sacrificing controls, atmospheric outline or the city lights used by the challenge.

### Implementation and acceptance checks

| Step | Deliverable | Pass condition |
| --- | --- | --- |
| 1A · Foundation | Local project, one canvas, camera, asset ownership, resize handling, touch and capability check. | A placeholder globe rotates on drag and resets on tap. Verify both browsers as early as available. |
| 1B · Earth | Local credited day, night, terrain and ocean maps with a directional Sun. | Day and night shading stays aligned while orbiting. City lights remain visible at low quality. |
| 1C · Atmosphere | Thin atmosphere, cloud motion and edge lighting. | No visible cloud seams or distracting flicker at zoom limits. |
| 1D · Space | Star field, Milky Way, distant Sun and final framing. | Earth remains legible against the sky in landscape and portrait. |
| 1E · Play test | Large controls, facts, spoken statistics, guided discovery, quality adjustment and diagnostics. | Complete the first minute with one finger and no reading. Test mute, replay, rapid taps, resize, suspend/resume, context recovery and a 15-minute run per tablet. |

**Verification** — Check type safety, build, lint and automated tests for zoom bounds, reset, narration interruption and discovery conditions. Record browser/device versions, observed frame times, quality setting and failures separately for each physical tablet. Desktop emulation alone cannot establish tablet performance. Observe whether the child can recover unaided and wants to explore again.

**Scope boundary** — Phase 1 ships one interactive Earth scene. Defer the Moon, system and galaxy maps, planetary flights, interstellar jumps and other planets. Only build the pieces needed by Earth now.

## Roadmap · Phases 2–4

The following describes the complete two-system prototype. Phase 2 changes the starting view from Earth to Sol.

## What the player sees

1. **Open on Sol.** Show the Sun, eight labeled planets, and an inviting highlight on Earth. Tap a globe or its label to approach. Use a short approach on first launch because there is no departure planet yet.
2. **Explore.** Drag to orbit. Pinch to change distance. A large System button pulls back to the map. Keep pinch limited to zoom. Keep the last planet marked as the departure point.
3. **Fly.** Tap Saturn. The map fades into a short departure from Earth, followed by an accelerating turn, a glimpse of Saturn off center, then a gentle arc into orbit above its rings. A tap on the current planet simply restores the saved camera.
4. **Jump.** Pull back from the system to the Milky Way. A Nearby Stars inset shows Sol and Proxima Centauri. Tap Proxima to jump, arrive at its system map, then tap Proxima b to orbit. A persistent Home control offers a direct trip back to Sol.

Use generous invisible touch targets around small bodies and their labels. Aim for 56 CSS pixels or the equivalent platform size. Give each gesture one owner. Releasing a pinch must never select a planet. Cross at most one map boundary per gesture, with a small dead band. Provide Skip and a reduced-motion dissolve for every trip. Keep labels anchored and hide overlapping minor labels before hiding a selected destination.

### Content boundary

- **Sol** — Sun and [all eight planets](https://science.nasa.gov/solar-system/planets/). All eight planets are selectable for orbit. Polish Earth and Saturn first. Use simpler materials on the rest until the travel loop works.
- **Proxima Centauri** — A contrasting red star and one explorable world, [Proxima Centauri b](https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/). Its 11.2-day year makes a good first fact. Label its visual appearance as an artist's impression. This is a curated subset of the system.
- **Milky Way** — Draw a galaxy backdrop and one local marker that opens the inset, expanded by default for this prototype. At [about 4.2 light-years apart in a galaxy roughly 100,000 light-years wide](https://science.nasa.gov/universe/stories/quick-reads/how-big-is-our-galaxy-the-milky-way/), the pair spans at most 0.084 pixels on a 2,000-pixel-wide galaxy. Label the inset and compressed system maps “Distances simplified.”
- **Later** — Moons, additional stars, cluster maps, ephemerides, surface landings and free piloting. A future cluster can use the same map selection interface to list its member systems. The first build needs no star catalog service.

## World and camera architecture

Use a single persistent scene with one camera, an HTML overlay and three independently replaceable views. A reusable local stage draws whichever planet is in focus. Avoid a separate authored level or movie for each route.

| View | Local units and representation | What stays in memory |
| --- | --- | --- |
| Galaxy | Normalized map coordinates, star markers and inset | Small catalog, UI, background and shared effects |
| System | Authored orbit bands in a small scene. Preserve ordering, enlarge tiny planets and space labels for taps. | One active system definition and its low-detail materials |
| Orbit | Center the target at the origin with radius 1. Fit the camera to its visible extent, including rings. | One close-up material set and the active system |
| Travel | Short camera paths in local units, sky rotation and moving foreground particles | Shared travel effects and the assets required for the current shot |

Keep astronomy values in named physical units. Never feed light-years into scene transforms. To blend between views, align the selected object's screen position and apparent radius, fade labels, then exchange the map proxy for the globe at matching size. Carry sky orientation and light direction across that cut. A map can retain the active system until another system is selected.

### Responsibilities

| Component | Owns | Constraint |
| --- | --- | --- |
| NavigationController | View state, active system ID, last visited body ID, saved orbit pose, pending trip ID | Only this controller commits arrivals. Opening a map never changes the departure body. |
| GestureRouter | Tap, drag, pinch, Back, Home and Skip | Sends intents to navigation. It never writes the camera directly. |
| GalaxyView / SystemView | Map geometry, labels, hit testing and selected marker | Use small proxies. Refer to destinations by ID. |
| OrbitRig | Yaw, pitch, distance, framing bounds and touch damping | Owns the camera only while orbit is interactive. |
| FlightDirector | Reusable departure, turn, approach, arrival and jump curves | Takes exclusive camera control during travel. Finishes on the precise pose OrbitRig inherits. |
| ContentLoader | Three.js resources grouped by shared, system and body ownership | Disposes owned resources once. A stale completion releases its result without changing the view. |
| PlanetRenderer | Unit sphere, optional clouds, atmosphere, rings and star direction | Chooses one material preset plus data per body. Has no navigation logic. |

### Navigation rules

```text
Boot -> System(Sol)
System -> Approach -> Orbit -> System -> Galaxy
System(last body A) -> PlanetFlight(A, B) -> Orbit(B)
Galaxy -> StarJump -> System(destination) -> Approach -> Orbit
```

Selecting the active system returns to its map. A jump to a new system clears the old departure body. Ignore further destination taps during travel. Skip shortens the animation but still waits for a renderable destination. If the app suspends, pause the clock. Resume at the same stage or recover to the last valid map. On load failure, show Retry and Home over the persistent galaxy view.

### Content contracts

Use JSON records validated against TypeScript data contracts. Use stable IDs and asset keys. A catalog entry must never hold a direct reference to a high-resolution texture or a scene graph.

| Record | Minimum fields | Example |
| --- | --- | --- |
| Destination | id, name, kind, regionId, mapPosition, systemKey | sol, Sol, system, nearby, authored position, systems/sol |
| System | id, starPreset, skyKey, bodies | proxima, redDwarf, skies/nearby, [proxima-b] |
| Body | id, name, orbitBand, phase, radiusKm if known, periodDays, preset, detailKey, visualSource, factSource | Saturn uses band 6, the ringed preset and bodies/saturn |
| FlightProfile | duration, position curve, aim curve, field of view, arrival framing, motion setting | Five-second planet flight with a shallow arc and eased stop |

Validate unique IDs, resolvable keys, non-overlapping initial labels and source credits at build time. Keep unknown values empty. Use original or appropriately licensed textures and record the source of each map.

## Making the flight convincing

The [reference clip](MassEffectAndromedaSpaceTravelClip.mp4) shows a map selection around 0–3 seconds, a departure globe around 5–8, a distant target growing from a dot around 14–20, and a settled view with information by 25. The later jump fills the frame around 45–51 and reveals a star and its surrounding system around 53–57. Borrow the motion cues. Give PlanetHunt its own sky, interaction design and timing.

**Planet flight, proposed 5 seconds**

| Time | Shot | Loading and control |
| --- | --- | --- |
| 0–1 s | Return from the map to the saved departure pose, then let the old planet slide off one side. | Hide labels. Transfer camera control to FlightDirector. |
| 1–2.5 s | Follow a shallow curved path through the sky. A few nearby dust particles streak past while distant stars stay fixed relative to one another. | Once the old globe leaves frame, release its detail assets and request the target's. |
| 2.5–4 s | Reveal the target as a lit dot a little off center. It grows rapidly and drifts toward the middle. | Use the map proxy until the matching detailed sphere is ready. Blend at small apparent size. |
| 4–5 s | Ease around the limb into a readable three-quarter view. Hold a clear silhouette of rings where present. | Match the camera pose, restore touch and fade in the name and one fact. |

Use the same curves for every pair. Tune the approach with the destination's ring extent, preferred lit side and camera distance. Control distance to get the desired **on-screen diameter** over time. A constant-speed straight line tends to leave a tiny dot for most of the flight followed by a sudden jump in size. Keep camera roll low and let the changing size carry the sense of speed.

**Star jump, proposed 7 seconds** — Spend about 1.5 seconds leaving the old view, 3.5 seconds in an original animated star tunnel, then 2 seconds revealing the new star and widening to its system. A shared, inexpensive scrolling texture and particle field can conceal the entire scene change. Hold the middle phase if necessary. An early Skip goes directly to a covered frame and shows the destination name while the load finishes.

### One-system memory rule

1. Keep only the small catalog, UI, common sphere meshes, shared shaders, fallback sky and jump effect permanently loaded.
2. Track shared and per-body resources separately. On exit, detach the group, stop animations and [dispose of owned Three.js resources](https://threejs.org/manual/pages/how-to-dispose-of-objects.html) including textures, geometries, materials and render targets. Keep shared resources until their last owner releases them.
3. Check that the target key exists. During a jump, cover the frame, clear old renderer references, retire old instances and release the outgoing detail and system handles. Finish the unload before requesting the new system. The transition can have zero active systems.
4. Load the destination map, initialize the star and camera, render one covered frame, then reveal it. Load close-up textures only when a body is selected. On failure release partial handles and return to the persistent galaxy view.
5. Verify zero live outgoing system references after each switch. Inspect actual memory separately. Allocator pools and GPU work can outlive a release call.

## Tablet rendering budget

Start with one camera and one light direction. Use a mipmapped surface map, a soft boundary between day and night, and a thin atmosphere bright near the edge. Add a drifting cloud layer, ocean highlights and night lights on Earth. Give Saturn a textured ring mesh with a simple analytical shadow. Use a tinted star sprite and halo for distant suns. Avoid real-time volumetric clouds, full-screen blur and shadow maps in the baseline.

| Measure | Initial target | Adjust first if slow |
| --- | --- | --- |
| Sustained frame time | 30 fps, about 33.3 ms per frame after 15 minutes. Try 60 fps only with headroom. | Reduce 3D render scale while keeping labels sharp. Then trim transparent effects and cloud layers. |
| Texture detail | 256–512 px wide map proxies, 2048 × 1024 close-up color maps. Test 4096 × 2048 on Earth if the device allows it. | Reduce secondary maps first. Clamp closest zoom before texels become obvious. |
| Memory | One system and at most one owned close-up set. No upward trend after warm-up on repeated jumps. | Check shared resources, lingering material references and duplicate textures. |
| Interaction | No blank frame, lost input, wrong arrival or visible hitch when switching owners. Flag frames above 100 ms. | Prewarm the small set of shaders and stagger texture uploads behind the travel effect. |

A 2048 × 1024 RGBA8 texture with a full mip chain is about 10.7 MiB uncompressed. Doubling both dimensions costs four times as much. Consider compressed textures after profiling. Track renderer texture and geometry counts alongside frame timings. These counts do not measure exact GPU memory in bytes.

## Later implementation and exit tests

| Step | Build | Pass condition |
| --- | --- | --- |
| 2. Earth to Saturn | Add the Sol map, reusable flight profile, ring shader, Skip and return to map. | Fly both directions repeatedly. The first touch after arrival never snaps the camera. Check a 4:3 and a widescreen layout. |
| 3. Proxima round trip | Add the galaxy inset, one-system loader, star jump, Proxima b and Home. | Run 20 round trips against local assets. Compare memory at the same Sol view after warm-up and at the end. Test Skip early and late, rapid taps, suspend/resume and a missing asset. |
| 4. Complete Sol | Add the six remaining planets as data and material presets. Tune the controls and visual quality. | Visit all eight planets, jump to Proxima b and return unaided. Verify every planet pair resolves to a valid departure and arrival. |

**Decision after step 2** — If the flight feels good and the tablet sustains the target, continue. If performance misses, isolate the cost of resolution, layers and texture uploads before adding more content. Repeat on both target tablet browsers.
