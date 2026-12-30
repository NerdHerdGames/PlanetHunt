# PlanetHunt

**Status — Phase 3 implemented.** The Milky Way connects 48 orbitable destinations across seven systems. The central black hole has its own close-up. See [README](README.md) for local startup and verification. Physical tablet performance and child play testing remain open.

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

## Phase 2 · Explore the Sol System

**Planning status** — Sol opens with Earth highlighted. Earth → Sol map → Mars → Sol map → Earth is playable with a ten-second flight between planets. Reduced motion uses a dissolve. Mercury adds a crater-ray discovery. Venus uses the viewing angle to teach crescent phases. Jupiter and Neptune have storm discoveries, while Saturn and Uranus use ring viewing angles.

**Proposed defaults** — Keep the Earth opening while it is the only destination in 2A. Once Mars is available in 2B, open on Sol as originally intended, with Earth highlighted. Make the Sun visible from the first map and refine it in 2D. Enable visits to the Sun, all eight planets and five dwarf planets. Keep moons, other stars and the Milky Way map for later phases.

### 2A · Sol view and quick pullback

**Implementation notes** — The orbit rig pauses in place while a temporary camera pulls back. The map uses an orthographic camera, a shared star field and small shaded spheres. One-finger horizontal drag rotates the orbital plane. The Earth label switches sides as the marker passes behind the Sun’s horizontal axis. Group expansion becomes relevant when more than one body is selectable.

1. **Establish the map layout.** Use the supplied screenshot for framing. Look obliquely across a tilted orbital plane with the bright Sun slightly below center, a soft horizontal flare, fine cyan orbit lines, a diffuse asteroid belt between Mars and Jupiter and a wide expanse of starry sky above. Keep PlanetHunt’s typography and icons. Use simple lit spheres with recognizable colors and just enough surface detail to distinguish them.
2. **Create a lightweight Sol catalog.** Define stable IDs, body kind, display names, map appearance, orbit band, starting angle and availability. Keep real distances separate from compressed display spacing. Lay out all future bodies early to test crowding. During 2A only Earth has a destination ring. Unavailable bodies remain scenery. Show the Sun even when the detailed Earth scene is unloaded.
3. **Add one-tap navigation.** Put a large orbital icon labeled “Sol System” in the top-left brand area of every orbit view. Keep pinch limited to zoom. Save the current body, camera angle, zoom and spin, stop narration, dismiss prompts and hand the camera to the transition. On the map, show a distinct current-location marker and a bright ring around each visitable sphere. Tapping the current body or Back restores the saved view. Preserve mute and fullscreen.
4. **Rehearse the pullback.** Follow the timing below. Use the sky-only interval to change scale. Keep the same sky orientation through the handoff. Render the first map frame before revealing it. Accept map taps only once the camera settles. Provide a short dissolve when reduced motion is enabled.
5. **Fit small screens.** Anchor each marker to the projected sphere. Give the entire sphere, ring and label one hit area at least 56 CSS pixels across. Arrange initial angles to avoid collisions. Allow the sky and outer paths to crop, but keep destinations reachable. For dense groups, a single tap should fan out separate labeled targets with leader lines. No precision pinch or dragging is required.

| Local reference clip | Planned response to the Sol button |
| --- | --- |
| 00:26.0–00:27.0 | The reference holds on the planet and clears the interface. Start fading controls immediately on tap. |
| 00:27.0–00:27.3 | Pull rapidly away from the planet until it leaves the frame. |
| 00:27.3–00:28.3 | Sweep through the star field with a gentle turn. Reveal the Sun and belt in the distance. |
| 00:28.3–00:29.0 | Ease into the inclined overview. Fade up orbit lines, touch rings and the current location last. |

**Review 2A** — Aim for about two seconds from tap to interactive map. From both zoom limits and the night side, return to the same Earth pose without a snap or black frame. Verify rapid taps, interrupted narration, reduced motion and portrait and landscape framing. Review a populated layout against the reference before investing in more close-ups.

### 2B · Mars and a repeatable planet authoring process

**Implementation notes** — The [planet authoring guide](docs/adding-a-planet.md) covers the typed registry, local media, terrain, discovery targets and test workflow. Opening Sol loads the sky and small previews. The current globe stays available until all incoming detail maps decode. Back restores the saved pose. Mars uses a fixed north-cap discovery and Earth samples city lights. Both share the orbit rig and audio player. Earth retains its five approved recordings. Female recordings are the default. The [narrator selection flag](README.md#narrator-selection) is off by default, hiding the picker and bypassing saved preferences. When enabled, the shared player uses the saved choice and falls back to female audio for cues without a male version. The Mars dust fact has both versions. The queue tracks missing female recordings and queued lines stay caption-only. After changes to a planet's facts, challenge, success or WAV files, run `npm run voice:queue` and include the [updated JSON](docs/voice-lines-to-generate.json).

1. **Extract what Earth and Mars share.** Move the Earth-specific texture list, initial pose, labels, facts and discovery callbacks out of the shared renderer and UI. Keep one orbit controller, one audio player and one loading lifecycle. Use a typed body record with optional material features. Make the existing Earth experience the regression case.
2. **Build Mars at Earth’s level of finish.** Source and credit low and standard resolution surface and relief maps. Frame the rusty terrain, polar caps, dark regions and thin dusty limb under directional sunlight. Give Mars its own rotation and tilt. Omit ocean glints, thick Earth clouds and city lights. Verify the night side remains legible.
3. **Give Mars the complete learning loop.** Provide three sourced, captioned facts, including a numerical comparison, and queue each missing voice line. Proposed discovery is “Find a polar cap.” Use a generous region matched to the visible texture, a guided turn, positive feedback and replay. Check that the feature is visible and reachable at both texture settings before recording.
4. **Enable Mars on the map.** Use a simple dissolve for Earth ↔ Mars until 2C. A first selection from Sol uses a short approach. Keep the outgoing body ID until the destination is ready. On failure, return to a usable map with Retry. Resume controls only after the destination pose is set.
5. **Document the procedure while adding Mars.** In 2B, write a repository guide at `docs/adding-a-planet.md` and link it from a short project `AGENTS.md`. Include a Mars example, file naming and data fields, texture orientation and resolutions, material options, scientific and visual credits, recording and caption checks, challenge coordinates, map placement, initial pose, loading and disposal, Pages-relative paths and tests. Record which files change for a routine addition and when a new shader is justified.

**Review 2B** — Switch Earth ↔ Mars repeatedly. Check facts, discovery, reset, mute, missing assets and both quality profiles. Verify no Earth labels, audio or city-light effects leak onto Mars. A future contributor should be able to identify every required asset and validation step from the guide.

### 2C · Reusable planet-to-planet flight

**Implementation notes** — The map hands a saved orbit to a temporary perspective camera. The flight follows an illustrative arc between the rotated map positions. At the default half speed it releases the departure globe at 2.76 s and holds the distant approach at 5.36 s if needed. The proxy fades as the detailed globe appears. Skip waits for a rendered destination before enabling orbit controls. The name and a silent fact appear on arrival. The original orbit camera remains available for recovery if loading fails.

1. **Replace the temporary dissolve for different destinations.** Use one flight director receiving departure ID, saved orbit pose, destination ID, current map positions and motion preference. Keep the short approach for the first selection and the quick return for the same body. The map preserves the last departure until arrival succeeds.
2. **Build the first route both ways.** Use the five-second profile below as a tuning baseline. Briefly recover the departure view, turn past its limb, accelerate through space, reveal the destination off center and ease into a well-lit orbit. Match the last flight frame to the first interactive frame. Hide map rings and labels during travel.
3. **Give the route spatial context.** Use the map positions to determine the heading, Sun direction and which objects could pass through the view. Maintain a continuous sky, stable distant stars and subtle nearby parallax. Render small bodies as lit points, then textured spheres when large enough to resolve. Preserve recognizable silhouettes such as rings. Fade between detail levels at matching apparent size. Let the route determine what appears. Some trips will show only the Sun, sky and destination.
4. **Bound loading costs.** Retain cheap map assets for flybys. Once the departure leaves frame, release its detailed resources and request the destination. Keep the target small until ready. Skip waits for a drawable frame. Handle rapid reselection, suspension, stale loads and failed loads through a single navigation state. Keep reduced-motion travel available.
5. **Test reuse.** Exercise Earth → Mars and Mars → Earth from arbitrary orbit angles, near and far zoom, first and repeat loads. Use a temporary test layout with a third body in view to verify parallax and occlusion. Ensure reversing a route requires no bespoke camera animation.

**Review 2C** — Complete 20 round trips, including early and late Skip, and inspect texture counts after warm-up. Check for camera snaps, clipping, sudden lighting changes and delayed touch response. Review the flight on both tablets before multiplying the content.

### 2D · Complete Sol

Use the [NASA planet and dwarf planet list](https://science.nasa.gov/solar-system/planets/) as the content checklist. Follow the 2B guide for each addition, including a discovery and five queued voice lines per new world. The map marks dwarf planets in purple. Two use spacecraft mosaics, and three have labeled artistic surfaces. The batches below group related features.

| Batch | New bodies | What the batch proves |
| --- | --- | --- |
| 1 | Mercury and Venus (complete) | Airless rocky terrain and a cloud-covered planet can use the same orbit experience. |
| 2 | Jupiter, Saturn (complete) | Gas bands, distinctive storms, rings, ring shadows and wider arrival framing work in orbit and flybys. |
| 3 | Uranus, Neptune (complete) | Extreme tilt, subtle rings and distinct ice giant colors remain readable on small screens. |
| 4 | Ceres, Pluto, Haumea, Makemake, Eris (implemented) | Belt and distant destinations remain easy to tap. Haumea has an elongated body and a circular ring. Illustrated surfaces carry a visible label. |
| 5 | Sun and final map pass (implemented) | The Sun turns with the map and has a gold target, close-up orbit and sunspot discovery. Planet lighting follows the Sun and orbit lines stay behind the worlds. |

The map has a fixed center and a separate rotating group for the worlds, asteroid belt and paths. Flight routes use the group’s current orientation. The Sun’s sphere turns with the same drag angle about a tilted axis relative to the camera. Its glow faces the camera, and its size leaves room for Mercury. Reduced motion stops idle rotation and keeps manual turns.

The Sun is a star at the origin. Both views use the same procedural shader and three illustrative sunspot groups. The low profile omits the finest granulation. On approach, the distant glow fades into the full surface. Solar orbit and departure hide the background Sun to avoid a duplicate.

**Review 2D** — Each of 14 destinations opens from the map and returns to it. Validate all 182 directed routes in data and sample short, long, ringed, solar and dwarf-planet trips visually. Confirm every destination has working captions, discovery, help and reset. Check that every spoken cue has a recording or a matching queue entry. Verify the child can find Earth from any world without reading.

### Release checks for every step

- Run lint, unit tests, production build and browser smoke tests. Extend checks for the new behavior at each step. Test the deployed repository subpath for assets and narration.
- Check the Galaxy Tab A9+ in Chrome and Fire HD in Silk in both orientations. Record actual model, browser and quality setting. Target 30 fps sustained after 15 minutes. Record untested devices separately.
- Keep the game playable at each milestone. A milestone review should include a short capture of the new interaction, device results and any unresolved visual or usability issues.

## Phase 3 · Nearby stars

All systems share the planet loader, orbit controls and local flights. The rotating Milky Way map uses original spiral artwork and seven selectable 3D stars. The stars reuse the system map shaders. Opening the galaxy loads only the spiral and star markers in addition to the active system. Returning to the map or starting a covered system swap releases the galaxy resources. The jump uses a procedural tunnel and samples the shared sky texture. [world.ts](src/world.ts) releases the old detail set, flight proxies and system before [system.ts](src/system.ts) requests the destination previews. The new scene must render under cover before the controls reappear. A failed preview batch releases decoded textures and returns to the galaxy with Retry and Home.

**Sagittarius A\*.** Tap the galactic center to enter the `core` view. The galaxy owns one screen-facing mesh for both scales. [The shader](src/black-hole.frag.glsl) approximates a lensed disk, a secondary image and a photon ring in one pass. The scale, color, disk angle and motion are illustrative. Dragging changes the viewing angle independently of the map. The parked system and orbit stay loaded, with no additional textures or system jump. Back restores the map orientation. Reduced motion skips the zoom and pauses the gas. The event horizon explanation is a silent map caption.

**Jump.** Pull back from the system to the Milky Way. Drag to spin the galaxy. Tap any star or label to jump to its system map, then choose a planet or the central star to orbit. A persistent Home control offers a direct trip back to Sol.

Use generous invisible touch targets around small bodies and their labels. Aim for 56 CSS pixels or the equivalent platform size. Give each gesture one owner. Releasing a pinch must never select a planet. Cross at most one map boundary per gesture, with a small dead band. Provide Skip and a reduced-motion dissolve for every trip. Keep labels anchored and hide overlapping minor labels before hiding a selected destination.

### Content boundary

- **Sol** — The Sun, eight planets and five dwarf planets from Phase 2.
- **Proxima Centauri** — Visit the red dwarf and its two confirmed planets in the [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/overview/Proxima%20Centauri%20d). [Proxima d](https://science.nasa.gov/exoplanet-catalog/proxima-centauri-d/) orbits in about 5.1 days, inside [Proxima b](https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/), which takes about 11.2 days. Their map bands preserve the approximate ratio of orbital distances. Both planetary surfaces and the star are artist’s impressions. Proxima c remains a candidate in this archive, so it is excluded from the playable map.
- **Additional systems** — TRAPPIST-1, Kepler-90, Kepler-186, Kepler-452 and 55 Cancri A contribute 26 planets and five stars. The [system catalog](src/sol.ts) records inner-to-outer order, projected map sizes, initial destinations and approximate distances. [Credits](public/credits.txt) include the catalogs and discovery-era distance estimates. Surface maps, storm bands, oceans, ice, rotation and tilts are illustrations. Star and surface types select shared shader programs.
- **Milky Way** — [The galaxy layout](src/galaxy.ts) spaces markers around a projected ellipse. Sol and Proxima Centauri share an angular slot with enough separation to tap each independently through a full turn. At [about 4.2 light-years apart in a galaxy roughly 100,000 light-years wide](https://science.nasa.gov/universe/stories/quick-reads/how-big-is-our-galaxy-the-milky-way/), the pair spans at most 0.084 pixels on a 2,000-pixel-wide galaxy. The maps label the scale simplification.
- **Later** — Moons, additional stars, cluster maps, ephemerides, surface landings and free piloting. A future cluster can use the same map selection interface to list its member systems. The first build needs no star catalog service.

## Shared architecture for Phases 2 and 3

Use a single persistent scene with one camera, an HTML overlay and three independently replaceable views. A reusable local stage draws whichever planet is in focus. Avoid a separate authored level or movie for each route.

| View | Local units and representation | What stays in memory |
| --- | --- | --- |
| Galaxy | Tilted spiral disk, star markers and anchored labels | Small catalog, UI, background and shared effects |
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
Boot -> Orbit(Earth) in 2A, then System(Sol) from 2B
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
| System | id, starPreset, skyKey, bodies | proxima, redDwarf, skies/nearby, [proximad, proximab] |
| Body | id, name, orbitBand, phase, radiusKm if known, periodDays, preset, detailKey, visualSource, factSource | Saturn uses band 6, the ringed preset and bodies/saturn |
| FlightProfile | duration, position curve, aim curve, field of view, arrival framing, motion setting | Ten-second planet flight at the default playback rate, with a shallow arc and eased stop |

Validate unique IDs, resolvable keys, non-overlapping initial labels and source credits at build time. Keep unknown values empty. Use original or appropriately licensed textures and record the source of each map.

## Making the flight convincing

The [reference clip](MassEffectAndromedaSpaceTravelClip.mp4) shows a map selection around 0–3 seconds, a departure globe around 5–8, a distant target growing from a dot around 14–20, and a settled view with information by 25. The later jump fills the frame around 45–51 and reveals a star and its surrounding system around 53–57. Borrow the motion cues. Give PlanetHunt its own sky, interaction design and timing.

**Planet flight, 5 seconds of animation time**

The table uses the base timeline. The `flightSpeed` multiplier in [flight.ts](src/flight.ts) defaults to `0.5`, so each second on this timeline takes two seconds of play time.

| Time | Shot | Loading and control |
| --- | --- | --- |
| 0–1 s | Return from the map to the saved departure pose, then let the old planet slide off one side. | Hide labels. Transfer camera control to FlightDirector. |
| 1–2.5 s | Follow a shallow curved path through the sky. A few nearby dust particles streak past while distant stars stay fixed relative to one another. | Once the old globe leaves frame, release its detail assets and request the target's. |
| 2.5–4 s | Reveal the target as a lit dot a little off center. It grows rapidly and drifts toward the middle. | Use the map proxy until the matching detailed sphere is ready. Blend at small apparent size. |
| 4–5 s | Ease around the limb into a readable three-quarter view. Hold a clear silhouette of rings where present. | Match the camera pose, restore touch and fade in the name and one fact. |

Use the same curves for every pair. Tune the approach with the destination's ring extent, preferred lit side and camera distance. Control distance to get the desired **on-screen diameter** over time. A constant-speed straight line tends to leave a tiny dot for most of the flight followed by a sudden jump in size. Keep camera roll low and let the changing size carry the sense of speed.

**Star jump, 7 seconds** — From a map, take 0.9 seconds to return to the saved orbit. Home from orbit starts at the current camera pose. The transport camera pulls back and sweeps past the globe as dust accelerates into the tunnel. Without a saved orbit, open the tunnel from the map. Release the old scene only under full cover, holding there if necessary. The final two seconds reveal the destination star and widen to its system. Skip goes directly to a covered frame and reduced motion uses a dissolve.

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

## Phase 3 exit test

| Step | Build | Pass condition |
| --- | --- | --- |
| 3. Proxima round trip | Add the Milky Way, one-system loader, star jumps, Home and six systems beyond Sol. | Run 20 round trips against local assets. Compare memory at the same Sol view after warm-up and at the end. Test Skip early and late, rapid taps, suspend/resume and a missing asset. |

**Browser results** — In local Chrome with software WebGL and a stepped animation clock, [the jump test](tests/jumps.mjs) completed ten measured round trips per profile under the Pages subpath. After warm-up the Sol map consistently reported 14 textures and 19 geometries, and Proxima reported 3 textures and 8 geometries. The samples include shared resources and exclude close-ups. Hardware memory, sustained frame rate and touch behavior on the two tablets still need on-device verification.
