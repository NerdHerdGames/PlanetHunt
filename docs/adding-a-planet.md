# Add a planet to PlanetHunt

Use Mars as the example for a rocky world. Earth shows how to add clouds, oceans and lights. Keep an entire visit playable with one finger, including discovery and reset.

## 1. Choose an ID and a place on the map

Find the existing entry in [sol.ts](../src/sol.ts). Choose the matching system in `systems`. The lowercase display name with spaces removed is the ID. A short map label can have a longer name in orbit, as with Proxima and Proxima Centauri. Registering that key in [planets.ts](../src/planets.ts) automatically enables its sphere, ring and label. Leave scenery unregistered. For a new map entry in that system supply the name, orbital band, starting degrees, radius, color and optional `'dwarf'` kind. Mars uses band 48, angle 339°, radius 2.85 and `#ef7952`. These are display values. Keep physical measurements in the science content.

Check the map at 1280×800, 600×960 and 800×480. Drag through a full rotation. Each button must include the label and sphere, measure at least 56 CSS pixels in each dimension and remain reachable. If labels overlap, adjust the starting angles or add group expansion before enabling a crowded set.

## 2. Prepare local art

Put files in `public/textures/`. Supply north-up, east-right, 2:1 equirectangular maps. Align the surface and relief at the same seam. Check a known landmark, the poles and the day/night boundary in the renderer.

| Purpose | Standard | Low |
| --- | --- | --- |
| Surface color | `2k_mars.jpg` (2048×1024) | `1k_mars.webp` (1024×512) |
| Tangent-space normals | `2k_mars_normal.webp` | `1k_mars_normal.webp` |
| Sol sphere | `mars_preview.webp` (256×128) | Shared with standard |

For Mars the color map came from [Solar System Scope](https://www.solarsystemscope.com/textures/). The relief comes from [NASA PDS MOLA MEGDR](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/), product `MEGT90N000EB.IMG`. Read 5760×2880 signed big-endian heights, rotate each row by half its width to put the seam at 180°, and average into each output grid. Compute central differences in metres with longitude wrapping. Divide by surface distances using a 3,389,500 m radius and a longitude spacing factor of max(0.22, cos(latitude)). Normalize (-9 × east slope, -9 × north slope, 1), then remap to RGB bytes. Relief is exaggerated for small screens. Check the alignment around Valles Marineris.

Add the author, URL, license, dataset ID where applicable, modifications and science references to [credits.txt](../public/credits.txt). Keep large raw sources and intermediate files outside `public/`.

## 3. Register the world and set the opening shot

Copy [mars.json](../src/mars.json) into `src/<id>.json`. Set `name`, `axialTilt` in degrees, a reliable `source`, a short, silent `arrival` fact that fits on one line in portrait, three `facts`, a `challenge` and a `success` line. Each line needs a unique `cue` and exact caption `text`. Include a simple numerical comparison. Verify each statement, as in [NASA’s Mars facts](https://science.nasa.gov/mars/facts/).

Import the JSON in `src/planets.ts` and add a typed entry. The Mars entry uses these settings.

```ts
mars: {
  content: mars, icons: [Ruler, Mountain, Moon], hunt: 'Find ice',
  shader: rocky, atmosphere: 'dusty',
  maps: { dayMap: 'mars.jpg', terrain: 'mars_normal.webp' },
  tiltDirection: 1, yaw: 0.04, eye: new Vector3(0, 0.45, 1).normalize(),
  spin: 0.0156,
  discovery: () => fixedSite(new Vector3(0, 1, 0), 0.8),
}
```

- Give each fact a Lucide icon in caption order. Keep the hunt label short.
- Name maps by shader uniform. Use the standard filename without the `2k_` prefix. The loader derives the low WebP name. Keep filenames to one extension.
- Reuse `rocky.frag.glsl` with `atmosphere: 'dusty'` for Mars or `'airless'` for Mercury’s sharper shadows and lack of atmospheric glow. For Venus, `venus.frag.glsl` uses a single opaque cloud map as `dayMap` and a golden glow. No terrain map is needed. Earth’s `planet.frag.glsl` also requires `nightMap`, `ocean` and `clouds`. Add a shader when the light or surface physics differ materially, for example atmospheric bands. Keep controls and resource ownership shared.
- Set `tiltDirection` to the sign of the displayed axial tilt. Set `yaw` in radians, `eye` to the normalized opening camera direction and `spin` to illustrative radians per second. Frame distinctive terrain on the lit side. Reset and first arrival use this same pose.

### Gas and ice giants

Use [giant.frag.glsl](../src/giant.frag.glsl) for opaque cloud decks. The four giants use local maps with enhanced colors for small screens. Set `rings.inner` and `rings.outer` in globe radii. [rings.ts](../src/rings.ts) attaches the ring mesh to the globe so tilt, visibility and disposal follow the same lifecycle. The optional `framing` multiplier reserves space for prominent rings and enables the lightweight Sol and flight versions. Saturn uses the alpha channel of a radial strip for ring density and shadows. Keep both strip ends transparent. Uranus, Jupiter and Neptune have illustrative ring profiles.

Jupiter and Neptune share a storm coordinate between the color shader and discovery. Recheck the positions on a 512×256 preview if the image changes. Neptune shows its historical Great Dark Spot. Saturn’s challenge checks for a nearly edge-on view of its rings, and Uranus checks for a view near either pole. Test guide and manual success, then return to Earth to check that the ring meshes and textures were released.

### The Sun

The Sun is Sol’s central `'star'` at band zero. Keep it out of the planet preview and orbit path loops. It uses `maps: {}` and a procedural surface with a corona. Edit `sunspots` in `src/planets.ts` to move a group in both views and its discovery target together. Check the gold ring and label through a full turn, then test flights to and from the Sun. Its five caption cues follow the same queue workflow as the planets.

The Proxima system uses the same star geometry and surface coordinates with bright active patches. Both planets use original color and relief maps. Proxima d has a sharp day-night boundary and Proxima b has a glowing twilight band. Treat all three as illustrations.

### Adding another star system

1. Check the host star, planet list, orbital periods and distance against a primary catalog. Record the sources in [credits.txt](../public/credits.txt) and the destination JSON. Preserve inner-to-outer order. For example, Kepler-90 i travels between c and d.
2. Register the star with `hostStar` and its planets with `exoplanet` in [planets.ts](../src/planets.ts). Pick a stellar color, a surface type per planet and a matching discovery (day, half or crescent). Use the shared `shaderDefines` so names containing hyphens or starting with digits work in GLSL. Match the captions to the challenge and make clear which features are imagined. Queue all five cues for each star and planet.
3. Use `planetarySystem` in [sol.ts](../src/sol.ts) to set the name, distance in light-years, highlighted planet, star color and list of bodies. Add a position in `slots` in [galaxy.ts](../src/galaxy.ts). Adjust the angular spacing if adding a slot. Keep the Sol and Proxima pair together and check the center, controls and labels through a full turn in both orientations.
4. The game generates galaxy buttons from `systemIds`. Add the new system to [the jump suite](../tests/jumps.mjs) and check the marker count, ordered destinations, outgoing resource counts, Home and failure recovery. Use a quoted attribute selector for IDs that begin with a number.

### Dwarf planets

Set the Sol entry’s kind to `'dwarf'` for purple targets and a dwarf planet caption in orbit. Use `dwarfSurface(id)` for the shaded local color and normal maps. Mark imagined surfaces with `illustrated: true` so the app displays “Artist’s impression”. Describe any missing data, fill and derived terrain in the credits. Only use real landmarks for a feature hunt. Ceres and Pluto use `mapSite` with image coordinates measured from a 640×320 copy of the source. Preserve the alignment and recheck these landmarks when changing maps.

Haumea uses three relative axis lengths in `shape`. Scale the surface geometry so its ring stays circular. Test changes in the map preview, during approach, in orbit and at reset. Pluto tilts around X to frame the heart upright. Use the same axis on approach and in orbit. Makemake and Eris use `phaseView` to find the half-lit and fully lit sides.

## 4. Test the discovery and queue the voice lines

A discovery factory runs once per loaded texture set. It returns a function receiving the Sun direction, eye direction and a guide flag. Both directions are globe-local unit vectors. Return a local site for **Show me**, and during free exploration return a site only when the feature is in view. Earth samples lit cities in its night map and checks sunlight. Mars accepts views within about 37° of local north because the dot product is at least 0.8. Mercury accepts any of five sunlit crater-ray sites within 26° of center. If its texture changes, recheck the pixel coordinates on the 1024×512 map and confirm a guided target is available throughout rotation.

Venus uses the angle between the Sun and camera. The guide aims for a dot product of −0.5, approximately a quarter-lit disk. Check the crescent from both the day and night sides.

For a fixed feature at normalized image coordinates `u` from the left and `v` from the top, set `a = 2πu`, `b = πv` and use `(-cos(a) sin(b), cos(b), sin(a) sin(b))`. Check manual drags, both poles, guided arrival, replay and reset in both profiles. The opening view should require a turn to win.

Write captions in the planet JSON and run `npm run voice:queue`. Commit the refreshed [voice recording queue](voice-lines-to-generate.json) alongside the planet. Confirm all three facts, the challenge and the success cue appear for a new world. Arrival is always silent. Leave missing recordings caption-only and skip placeholder WAVs.

Each queue item contains the planet, cue ID, exact spoken text, source file, source field and required WAV path. Edit the source field and rebuild the queue instead of editing the generated file. The app skips playback for queued cues and the captions remain interactive. Test the complete discovery loop and fact cycling without audio requests. `npm test` checks for stale or missing entries.

### Record female lines first

1. Leave [narrator selection](../README.md#narrator-selection) off. The queue lists missing female recordings. Use each entry's exact `text` and `output`. The Mars reference is [Lauren](../public/voice/mars-dust.wav), recorded with ElevenLabs Eleven v4. Preserve Earth's five approved recordings.
2. Save each approved take as a 24 kHz, 16-bit mono PCM WAV in `public/voice/<cue>.wav`. Credit the recording in [credits.txt](../public/credits.txt). If a caption changes, retire the outdated WAV before refreshing the queue.
3. Run `npm run voice:queue` after each batch and include the refreshed JSON with the WAVs. Run `npm test` and check playback, captions and mute in orbit. The queue checks filenames, so listen to verify the words and timing.

### Add male lines later

Use the same caption and cue ID. Save the matching WAV in `public/voice/male/<cue>.wav` and add its cue ID to `maleCues` in [narration.ts](../src/narration.ts). The existing [Rock sample](../public/voice/male/mars-dust.wav) uses ElevenLabs Eleven v4 and the cue `mars-dust`. The queue only checks the default path. A male WAV alone leaves a queued cue silent.

Enable `VITE_NARRATOR_SELECTION=true` for testing. Compare both voices on the same caption, then check a cue with only a female recording. It should play that recording for either choice. The switch controls the picker and playback. Files under `public/voice/male/` remain in the published assets even when the switch is off.

### Match the Earth narrator

Use Earth as the listening reference for the female recordings. The target is a soft adult female voice with a gentle British accent. Compare [the introduction](../public/voice/home.wav), [a fact](../public/voice/day.wav), [the prompt](../public/voice/find.wav) and [the celebration](../public/voice/found.wav).

- The original Sound VoiceCaster catalog ID is `voice_vc_e73ffe29789c_a0bef9d1e30c43f694f45af398591da5`. Keep private recording data out of version control. A matching ID alone does not guarantee a matching performance.
- Start with a short fact. Give the narrator this direction. “Speak softly to one curious listener. Keep a steady close-mic distance. Pause briefly between thoughts. Smile gently on a question and let the discovery sound quietly delighted.” Keep the line conversational and leave time for the final syllable.
- Work in short groups of related lines. Compare the beginning and end of each group to Earth before accepting it. Listen for a change in speaker, register, accent or delivery. Use gain and timing edits for volume and pauses. A different speaker needs a different take.
- Run `npm run compare:voice -- mars` with the destination ID in place of `mars`. Listen to `.local/compare-earth-mars.wav` at a fixed volume. Each Earth line plays immediately before its counterpart at the original level. Check the three facts, prompt and congratulations on tablet speakers too.

## 5. Keep loading and disposal shared

[world.ts](../src/world.ts) owns the sky, map and one orbit rig. [planet.ts](../src/planet.ts) decodes a detail set off scene, tries low resolution if the standard set fails, and releases partial textures. On a flight, the orbit camera stays parked. The renderer saves spin and cloud drift, releases the previous globe after its limb leaves view and then requests detail. Back can reload the saved world after a failure. Reduced-motion switches decode before swapping, so decoded images may overlap briefly in CPU memory. Include new owned resources in disposal. Keep map previews independent of close-up maps.

Use `import.meta.env.BASE_URL` for runtime URLs so assets resolve under the Pages repository path. Avoid remote runtime requests. A routine addition changes the content JSON, registry, textures, generated recording queue, credits and browser tests. Change `sol.ts` for placement as needed. The shared UI and camera need no per-planet branches.

[Flight timing](../src/flight.ts) and [transit rendering](../src/transit.ts) work in either direction from map positions. Reuse them for new destinations. Check that the lit preview hands off cleanly, the arrival view matches reset, and any rings fit the final shot. A map ring mesh alone only covers the flyby. A ringed destination needs corresponding detail geometry.

## 6. Verify

Run `npm run format`, `npm run lint`, `npm test`, `npm run build`, then `npm run smoke` with Chrome installed. Use `npm.cmd` if PowerShell blocks npm scripts. [Catalog tests](../tests/planets.test.ts) enumerate the destinations. Extend [browser tests](../tests/browser.mjs) for the new marker, captions, sound and discovery. Update the expected count of visitable bodies.

Review screenshots in `.local/`. Test first visit, changing planets, current-location return, reduced motion and broken textures with Retry. Compare `?quality=low&debug` and `?quality=standard&debug` over repeated trips. Texture counts should return to the same value on revisiting a world. Complete the [tablet checklist](../README.md#on-device-checklist) on the Galaxy Tab A9+ and Fire HD when available.
