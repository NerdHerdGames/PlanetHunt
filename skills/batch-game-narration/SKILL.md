---
name: batch-game-narration
description: Plan, estimate, record, resume, and verify game voice lines with the connected ElevenLabs plugin. Use for PlanetHunt, voice-lines-to-generate.json, Lauren or alternate narrator batches, per-planet WAV imports, and related game narration queues.
---

# Batch game narration

Use the user's requested scope. For planning, counts, estimates, setup or dry runs, leave project files unchanged, skip the paid steps and report the result. Creating this skill is never authorization to generate speech. For authorized recording, continue through the requested scope in small batches. Never buy credits or substitute a voice.

## Plan

Work from the game root. Read project guidance, the recording queue, caption sources, narration loader, credit file and relevant tests. Preserve existing changes. In PlanetHunt check `AGENTS.md`, `docs/adding-a-planet.md`, `ARCHITECTURE.md` and README verification steps. Set the paths below in PowerShell. Adjust the skill path if installed elsewhere.

```powershell
$b = 'skills/batch-game-narration/scripts/batch.mjs'
$a = 'skills/batch-game-narration/scripts/audio.mjs'
node $b plan
node $b list --planet jupiter
node $b verify --planet mars
```

Use Node 24. Conversion uses the project's playwright-core and installed Chrome. Omit `--planet` for all destinations or pass a cue immediately after the command. Use the source filename stem for a planet. Use `list --limit 5` to page through outstanding work after installing each batch. Counts and estimates cover all matching ready cues before the limit. Check `queueCurrent`. Resolve stale sources before generation. On authorized project edits refresh with `npm run voice:queue`. Never edit generated JSON by hand.

- Use Lauren, voice ID `DODLEQrClDo8wCz460ld`, model `eleven_v4`, one take per cue and default model settings for PlanetHunt. Keep exact punctuation, no direction tags. Use `--voice ID` and `--model ID` for explicit overrides on every invocation.
- Preserve Earth, existing recordings and silent arrival. Place default WAVs in `public/voice/`. Use `--male --voice ID` only for a requested alternate pass, or supply the ID via `PLANETHUNT_MALE_VOICE_ID`. Match the requested voice using the user's ID or ElevenLabs voice list. Select alternate candidates from the full catalog with existing female audio, including cues already removed from the pending queue. Use `public/voice/male/`. Keep custom voice details private.
- Report `approxReadyCredits` as a historical estimate only. It sums half the character count rounded up per cue based on the Mars takes. For a provider quote use ElevenLabs `creative_generate_speech` with `estimate_only: true`, exact text as `prompt`, the selected `voice_id`, `model_id` and `generations_count: 1`. Sum individual estimates and check blocking errors. Respect any user budget, including already submitted jobs. Stop paid work before exceeding it. Never present projected cost as actual usage.
- In other games, map the project's cue, caption, narrator, file and build conventions first. Use the audio helper for compatible PCM targets. Use the batch helper only for the PlanetHunt schema or a compatible isolated staging copy. Do not assume a voice, pricing or output format for other projects.

## Submit and resume

Use the connected ElevenLabs creative tools through the agent. The scripts run locally and cannot order speech. Keep job data in ignored `.local/narration/<female|male>/`. Never commit private records, API keys or temporary links. Keep the same workspace across batches. If the ledger is unavailable after an interruption, reconcile recent provider runs before ordering anything.

1. Group by destination, usually five cues. Reuse a dedicated flow or call `creative_create_flow` once per batch. For each `ready` cue, run `node $b claim CUE FLOW_ID` immediately before submission. Use the returned JSON unchanged as the arguments to one `creative_generate_speech` call. Only submit after a successful claim. Never send a list of lines as one prompt.
2. Immediately save each successful response with `node $b track CUE FLOW_ID SESSION_ID GENERATION_ID CREDITS`. Use the first session ID, matching pending generation ID and corresponding `results[].credit_costs` entry. Omit the last argument if cost is unknown. Record one job before submitting the next. If a call times out, reconcile it. Repeating a generation can charge twice.
3. For `poll` entries, read the cue's `.job.json`. Call `creative_get_flow_run_status` with the flow and its session IDs. Honor `poll_after_seconds`. Match by generation ID, never by array position. Check failures, voice ID, model, exact prompt, alignment words when available and duration. For expired links poll the same job again.
4. For `reconcile`, inspect the claim's flow with `creative_get_flow` and the matching node or run. Only bind a unique matching existing job using `track`. For ambiguous, failed or conflicting entries, preserve records and defer that cue. Continue independent work when safe. Never clear a claim to retry a charge automatically. Stop new orders on systemic errors or depleted credits.

## Convert and review

Take the matching `media` record from the completed status, using the corresponding `generation_links[].download_url` as its `url`. Pass one compact JSON object on stdin containing `generation_id`, `model_id`, `voice.voice_id`, `prompt` and `url`. Keep signed links out of chat and logs. For PowerShell, pass the JSON safely using a single-quoted here-string or encode it as UTF-8 base64 and decode locally. Example with the record held in memory as `$media`:

```powershell
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$media | ConvertTo-Json -Depth 8 -Compress | node $b prepare CUE
```

Use the matching download host or the provider's fallback URL. For `convert` or `review` entries rerun `prepare` without stdin. Reuse existing media for download and conversion failures. If a local download is corrupt, quarantine that MP3 and fetch the same generation again. The scripts use exclusive writes and refuse conflicting claims. Never silently replace installed audio.

- Listen to staged WAVs. Check names, full words, tone, pauses and ending. Compare levels with Mars at fixed volume. Flag mismatches, extreme levels or inconsistent durations before installing. The helper checks RIFF integrity, mono 24 kHz PCM16, silence and full-scale samples. For standalone conversion use `node $a input.mp3 output.wav`. For inspection use `node $a file.wav`.
- After review run `node $b install CUE` for each approved take. Repeat the same voice, model and role options. For male takes register installed cues in `maleCues` in `src/narration.ts` and leave `VITE_NARRATOR_SELECTION` off by default. Verify fallback to the female voice. Keep pending cues caption-only.
- Credit installed takes in `public/credits.txt`. Refresh the queue after each batch, including partial progress, and check the diff against the exact installed default cues. Run `node $b plan` again before continuing. Run `node $b verify --planet ID` for complete worlds or `node $b verify CUE` for individual takes.

## Verify

Run `npm run compare:voice -- ID` for complete worlds. Preserve the comparison WAV under `.local`. Run README checks, including lint, tests, a fresh production build and browser smoke tests on both profiles. Confirm playback events, interruption, mute, captions, correct narrator, silent arrival, challenge and success. Check any explicitly requested flag-on build separately.

As the queue shrinks, inspect `tests/jumps.mjs` for assertions that every caption is pending. Source expected captions from planet JSON and check requests against actual availability. Dismiss each speaking fact before advancing, since tapping during speech replays it. Keep assertions against requests for pending files. Check an empty queue too. Report installed, skipped, unresolved and remaining cues, verified credits, and any tests that could not run.
