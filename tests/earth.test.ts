import { describe, expect, it, vi } from 'vitest'
import { Vector3 } from 'three'
import { framing, zoom, findLights, factIndex } from '../src/logic'
import { Narrator } from '../src/narration'
import { existsSync } from 'node:fs'
import earth from '../src/earth.json'

describe('camera', () => {
  it('keeps repeated zoom steps in range and the home view inside the screen', () => {
    expect(zoom(0)).toBe(0.72)
    expect(zoom(1)).toBe(1)
    expect(zoom(1000)).toBe(1.64)
    for (const [w, h] of [
      [1280, 800],
      [800, 1280],
      [800, 480],
      [360, 720],
    ]) {
      const { diameter, center } = framing(w, h)
      expect(diameter).toBeLessThan(w)
      expect(center * h - diameter / 2).toBeGreaterThan(40)
      expect(center * h + diameter / 2).toBeLessThan(h - 65)
    }
  })
  it('accepts only a night-side light within the central viewing cone', () => {
    const light = new Vector3(-1, 0, 0),
      eye = new Vector3(1, 0, 0)
    const near = new Vector3(1, 0.25, 0).normalize()
    expect(findLights([near], light, eye, 0.93)).toBe(near)
    expect(findLights([near], eye, eye, 0.93)).toBeUndefined()
    expect(findLights([near], light, light, 0.93)).toBeUndefined()
    expect(findLights([new Vector3(0.6, 0.8, 0)], light, eye, 0.93)).toBeUndefined()
    expect(findLights([], light, eye, -2)).toBeUndefined()
  })
})
describe('learning cues', () => {
  it('replays during speech and wraps after the last fact', () => {
    expect(factIndex(-1, false, 3)).toBe(0)
    expect(factIndex(1, true, 3)).toBe(1)
    expect(factIndex(2, false, 3)).toBe(0)
  })
  it('does not let an interrupted cue finish a newer one or speak while muted', async () => {
    const media = {
      play: vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined),
      pause: vi.fn(),
      muted: false,
    }
    const narrator = new Narrator(media as unknown as HTMLAudioElement)
    narrator.play('find')
    narrator.play('found')
    await Promise.resolve()
    expect(narrator.playing).toBe('found')
    expect(media.pause).toHaveBeenCalledTimes(2)
    narrator.muted = true
    narrator.play('day')
    expect(media.play).toHaveBeenCalledTimes(2)
    expect(narrator.playing).toBe('')
  })
  it('includes a recording for every caption', () => {
    for (const item of [...earth.facts, earth.challenge, earth.success]) {
      expect(existsSync('public/voice/' + item.cue + '.wav')).toBe(true)
    }
  })
})
