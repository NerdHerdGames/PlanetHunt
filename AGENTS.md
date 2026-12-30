# PlanetHunt

For work on a planet, read [Adding a planet](docs/adding-a-planet.md) and use Mars as the rocky-world example. Check [ARCHITECTURE.md](ARCHITECTURE.md) for phase scope.

Keep touch controls, the orbit rig, narration and loading shared. Use local, credited assets and Pages-relative URLs. Preserve one-finger play and both texture profiles. Run the checks in [README.md](README.md#verify), including a fresh build before browser smoke tests.

For narration estimates, recording, recovery and WAV imports, use [Batch Game Narration](skills/batch-game-narration/SKILL.md). Keep estimates and dry runs free of paid generation.

Record [female narration first](docs/adding-a-planet.md#record-female-lines-first). Keep [narrator selection](README.md#narrator-selection) off by default until the male recordings are ready. Preserve Earth's five recordings. For every planet, write the three fact captions, challenge and success in `src/<id>.json`. Run `npm run voice:queue` after caption or WAV changes and include [the generated recording queue](docs/voice-lines-to-generate.json) in the change. Keep pending lines caption-only. Leave the arrival fact silent.
