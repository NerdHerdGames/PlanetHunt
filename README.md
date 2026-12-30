# PlanetHunt • Explore seven star systems

PlanetHunt opens on the Sol System map. Explore 48 destinations across seven systems, each with three facts and a discovery challenge. You can also visit the black hole Sagittarius A\* at the center of the galaxy. See the [architecture plan](ARCHITECTURE.md) and [guide to adding a planet](docs/adding-a-planet.md).

## Start on this PC

Use Node.js 24 and npm in the project directory. Dependencies are already installed in this workspace. On a fresh checkout run `npm ci`. Start development with `npm run dev` and open the printed local address. Use `npm.cmd` if PowerShell blocks npm.ps1.

## Play on a tablet

### GitHub Pages

The workflow in .github/workflows/pages.yml builds and deploys dist on pushes to main or master, or through Actions → Deploy PlanetHunt to GitHub Pages → Run workflow. It runs lint, unit tests and the production build before deployment.

In NerdHerdGames/PlanetHunt, open Settings → Pages and select GitHub Actions as the build source. Push the workflow and application files to main or master. The expected address is https://nerdherdgames.github.io/PlanetHunt/. The deployment job reports the final URL.

No repository secrets or personal access token are required. GitHub supplies the job token and OIDC identity. Repository or organization policies must permit GitHub Pages, these Actions and the github-pages deployment environment. If that environment restricts branches, allow the branch you deploy.

The relative Vite base and asset URLs support the repository subdirectory. The public site serves only dist, including credited textures and narration. The reference video and .local files are excluded. Internet access is required to load this version on another device.

### Local Wi-Fi

1. Put the PC and tablet on the same trusted private Wi-Fi network.
2. On the PC run `npm run tablet`. This builds the project and serves only the production files from `dist`. It listens on all network interfaces while running. Allow private network access for Node if prompted.
3. Open the printed **Network** URL for the PC's Wi-Fi adapter on the tablet. Use Chrome on the Galaxy Tab A9+ or Silk on Fire HD. The tablet cannot use the PC's localhost address.
4. Leave the PC awake and the terminal running. Stop the server with Ctrl+C. Re-run after changes.

All play assets are served locally. No account, external CDN or runtime internet access is needed. The tablet still needs the local server. Standalone installation is outside Phase 1.

## Destinations

Tap **Milky Way** and choose a star. The gold arrow on arrival points to a suggested first stop. You can visit the star itself and every planet on the map.

| System | Approximate distance from Earth | Planets from the star outward | Suggested first stop |
| --- | ---: | --- | --- |
| Sol | Home | Eight planets and five dwarf planets | Earth |
| Proxima Centauri | 4.2 light-years | d, b | Proxima b |
| TRAPPIST-1 | 40 light-years | b, c, d, e, f, g, h | TRAPPIST-1 e |
| 55 Cancri A | 41 light-years | e, b, c, f, d | 55 Cancri e |
| Kepler-186 | 580 light-years | b, c, d, e, f | Kepler-186 f |
| Kepler-452 | 1,400 light-years | b | Kepler-452 b |
| Kepler-90 | 2,540 light-years | b, c, i, d, e, f, g, h | Kepler-90 i |

The maps exaggerate spacing for small fingers. The distance labels for Kepler-90 and Kepler-452 use rounded discovery-era estimates. The [science and artwork credits](public/credits.txt) link to the latest catalog measurements. All exoplanet views are artist’s impressions.

## Play

- Tap **Milky Way** on any system map. Drag to spin the galaxy, then tap a star, its ring or its name. A gold arrow marks the current system. Sol and Proxima Centauri move together on the same spiral arm, with a small gap between their touch targets. Tap a different star for a seven-second jump.
- Tap **Sagittarius A\*** or the dark center of the Milky Way for a close-up. Drag down to look over the glowing disk, up to see it edge-on and sideways to turn it. **Back** or Escape restores your galaxy view. The black hole is enlarged for play. The bright ring shows bent light around the shadow. The event horizon lies inside it.
- At Proxima Centauri, tap **Proxima d** on the inner orbit and try **Find day** to see its sunny side. Fly to **Proxima b** on the outer orbit and try **Find dusk** to bring the boundary between day and night to the middle. Tap **Proxima** for a close-up of the red dwarf and try **Find sparks**. All three views are artist’s impressions.
- A jump briefly returns to your last planet or star. Watch it fall away as you accelerate into the star tunnel. If you haven't visited a world yet, the tunnel opens from the map.
- Tap the house to go **Home** to Sol from any other system, including directly from orbit. Selecting the current system in the galaxy preserves its map angle and saved orbit. A jump to a different system releases the old map and clears that orbit. **Skip** or Escape shortens the trip. Reduced motion replaces the departure and tunnel with a dissolve.

- Drag the Sol map and watch the dark sunspots move across the Sun. Tap the gold ring or **Sun** label to visit our star. In orbit, tap **Find spots** and drag a dark patch to the middle. The surface is an artist’s impression.
- Tap the system name in the upper left for a two-second pullback. Drag horizontally to turn the map. Tap the current destination, its name or **Back** to restore the saved orbit. Escape also returns. With reduced motion, a short fade replaces the pullback.
- The Sun, eight planets, five dwarf planets and asteroid belt use illustrative positions and exaggerated sizes. Earth is highlighted on first open. Tap any glowing ring or label. Cyan marks planets and purple marks dwarf planets. The first visit uses a short approach. Choose a different destination for a ten-second flight. Tap **Skip** or press Escape to arrive as soon as the destination is ready. Reduced motion uses a short fade. The arrival caption is silent so the player can choose when to hear a fact. If loading fails, use **Retry** or choose another destination. Opening the map stops speech and clears the current prompt. Mute and fullscreen settings carry across views.
- Drag the sky or globe to orbit. Tap **+** or **−** to zoom. Pinch or wheel also work. The circular arrow returns to the starting view.
- Tap **Facts** in orbit. During a recording another tap repeats that fact. After it ends a tap advances to the next. Muting keeps captions available. The speaker button restores speech for the current caption.
- Lauren narrates all three Mars facts, the ice cap challenge and the success message. Earth keeps its original five recordings. [Pending lines](docs/voice-lines-to-generate.json) show captions only.
- Tap **Find lights** and bring some golden lights toward the middle of Earth. On Mars tap **Find ice** and drag down to see the white north polar cap. On Mercury tap **Find rays** and center a bright star-shaped splash around a crater. On Venus tap **Find crescent** and drag until the sunlit side looks like a banana. Tap **Show me** for a guided turn. Tap **Play again** to restart or **×** to keep exploring.
- On Jupiter, **Find red spot** centers the Great Red Spot. On Saturn, **Thin rings** asks for an edge-on view. On Uranus, **Find hoop** asks for a circular view from above a pole. On Neptune, **Find storm** centers the historical Great Dark Spot. See the [science and artwork credits](public/credits.txt) for the sources and illustrative changes.
- On Ceres, **Find salt** centers the bright deposits in Occator Crater. On Pluto, **Find heart** centers the pale heart-shaped region. On Haumea, **Wide side** asks for a broadside view. On Makemake, **Find half** asks for a half-lit disk. On Eris, **Full glow** asks for a fully lit view.
- Ceres and Pluto use spacecraft mosaics with illustrative polar fill. Haumea, Makemake and Eris use artist’s impressions labeled in orbit. Their surface patterns are imagined.
- Desktop shortcuts include the arrow keys, + and −, Home to reset and Escape to dismiss. The browser's reduced motion setting disables idle rotation and shortens guided movements.

## Narrator selection

The `VITE_NARRATOR_SELECTION` feature flag defaults to **off**. The game hides the picker and uses the default female recordings. It ignores any saved male preference and keeps it for later. Mute and captions still work. Leave the flag off while adding [female recordings](docs/adding-a-planet.md#record-female-lines-first).

To test both voices in PowerShell, start Vite with the flag enabled.

```powershell
$env:VITE_NARRATOR_SELECTION = 'true'
npm run dev
```

Visit Mars and open the second **Mars facts** caption. Choose **Narrator** next to the speaker, then **Male** or **Female**. The Mars dust fact replays in the selected voice unless muted. The browser remembers this choice. Cues without an alternate still use the female recording.

Stop Vite and run `Remove-Item Env:VITE_NARRATOR_SELECTION` in that shell to restore the default. Restart the dev server or rebuild for changes to take effect. For a production test, run `npm run build` and `npm run smoke` with the same flag value. Only the exact value `true` enables selection. GitHub Pages builds default to off.

## Adjust flight speed

Change `jumpDuration` in [src/jump.ts](src/jump.ts) in milliseconds to adjust interstellar travel independently of local flights.

Change `flightSpeed` near the top of [src/flight.ts](src/flight.ts). It multiplies the playback rate of the whole planet-to-planet sequence, including the camera, dust and loading cues. Use a positive number. The default `0.5` takes about 10 seconds, `1` takes 5 seconds and `0.25` takes 20 seconds. Loading can extend the trip. The first approach, Sol map pullback, return to the same planet, Skip and reduced-motion fade keep their own timing.

## Verify

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check application and tests |
| `npm run voice:queue` | Refresh the [pending narration JSON](docs/voice-lines-to-generate.json) from the planet captions and available WAV files. |
| `npm run compare:voice -- mars` | Pair each Earth clip with its Mars counterpart in `.local/compare-earth-mars.wav`. See [narration guidance](docs/adding-a-planet.md#match-the-earth-narrator). |
| `npm test` | Run Vitest logic and recording checks |
| `npm run build` | Strict TypeScript check and production bundle |
| `npm run smoke` | Exercise the latest build in installed Chrome with Playwright and software WebGL. Build first. Screenshots go to .local. |
| `npm run format` | Run Prettier |

The smoke test uses touch emulation and checks both texture sets, all five recordings on each of Earth and Mars, pending captions, assisted and unassisted discovery, reset, pinch, and context recovery. It also spins the Sol map, checks narration interruption, taps the Earth label and compares the rendered globe before and after a reduced-motion return at each zoom limit. It checks repeated Earth and Mars switches, broken texture recovery with Retry and unexpected off-origin requests. The flight suite steps the animation clock through 20 Earth–Mars round trips plus a tour of the four outer planets, five dwarf planets and the Sun across the two profiles, compares texture counts at matching map views and exercises Skip, delayed downloads, failed arrivals and resume. Its simulated frame times do not measure mobile GPU performance.

The browser suite serves the production build under `/PlanetHunt/` locally. The interstellar checks cover 20 round trips across two profiles, compare renderer geometry and texture counts, simulate a missing preview, retry and suspension, and verify the Proxima discoveries by touch and with help. The suite also visits all 31 destinations in the five additional systems, checks their caption and discovery controls, and returns Home.

### On-device checklist

Append `?debug` to the address for frame rate, worst frame time in the sample, drawing buffer size, texture count and current view. Force smaller textures with `?quality=low&debug` or try the larger set with `?quality=standard&debug`. The app also reduces drawing resolution if sustained rendering drops below 27 fps. A texture count does not report memory in bytes.

For each tablet, record model, generation, OS and browser. Verify WebGL 2 startup, touch accuracy, narration volume, rotation between portrait and landscape, app switching and return. Run for 15 minutes including repeated resets and discoveries. Aim for at least 30 fps, stable texture counts, no freezes and no lost controls. Confirm a child can play with one finger and find the reset button independently.

| Device | Browser | Status |
| --- | --- | --- |
| Galaxy Tab A9+ | Chrome | Awaiting physical test |
| Fire HD, generation to be confirmed | Silk | Awaiting WebGL 2 and physical test |

## Source map

- `src/galaxy.ts` places seven selectable 3D stars and Sagittarius A\* on the Milky Way. `src/black-hole.frag.glsl` draws the shadow and hot gas. `src/galaxy.css` styles the labels and controls. `src/jump.ts` and `src/jump.frag.glsl` animate the tunnel while `src/world.ts` switches systems.

- `src/sol.ts` defines the seven system catalogs, map framing and transition timing. `src/system.ts` creates the inclined map, lights the small globes and positions destination controls. `src/labels.ts` keeps labels clear of the Sun and touch targets as the map rotates.
- `src/solar-surface.frag.glsl` shades the Sun’s 3D surface in both views. `src/planets.ts` defines the three sunspot groups used by the shader and the discovery challenge. `src/map-sun.frag.glsl` draws the corona on the map and the distant Sun in flight. The browser test checks the disk after each quarter turn in landscape and portrait.
- `src/flight.ts` defines timing and route geometry. `src/transit.ts` directs the camera, Sun, flybys and proxy handoff. `src/dust.ts` draws nearby particles in one pass.
- `src/world.ts` owns Three.js resources, camera framing, motion, loading and adaptive resolution. `src/sky.ts` and the GLSL shaders render the sky, planets and atmospheres.
- `src/planets.ts` defines each planet’s appearance, discovery and content. `src/planet.ts` loads and disposes the detailed meshes and textures. `src/rings.ts` creates the tilted ring geometry for close-ups and previews.
- `src/logic.ts` maps bright pixels in the night texture to globe coordinates. Discovery checks the camera and Sun directions in that same coordinate space.
- `src/main.ts` connects controls and captions. `src/narration.ts` owns one audio player. Each cue in `src/<planet>.json` either plays `public/voice/<cue>.wav` or appears in the recording queue. Optional male recordings live at `public/voice/male/<cue>.wav` and are registered in `maleCues`. The queue tracks missing default recordings.
- See [asset credits and licenses](public/credits.txt). Original reference footage and development scratch files are excluded from the app and repository.
