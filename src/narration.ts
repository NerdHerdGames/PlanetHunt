import queue from '../docs/voice-lines-to-generate.json'

const pending = new Set(queue.map((line: { cue: string }) => line.cue))
const maleCues = new Set(['mars-dust'])
const preferenceKey = 'planetHunt.narrator'
type Voice = 'female' | 'male'

function savedVoice(): Voice {
  try {
    return localStorage.getItem(preferenceKey) === 'male' ? 'male' : 'female'
  } catch {
    return 'female'
  }
}

export class Narrator {
  readonly selectionEnabled = import.meta.env.VITE_NARRATOR_SELECTION === 'true'
  private preference: Voice = this.selectionEnabled ? savedVoice() : 'female'
  private sequence = 0
  private active = ''
  constructor(private readonly audio = new Audio()) {}
  get voice() {
    return this.preference
  }
  set voice(value: Voice) {
    if (!this.selectionEnabled) return
    this.preference = value
    try {
      localStorage.setItem(preferenceKey, value)
    } catch {
      // Keep the selection for this session if storage is disabled.
    }
  }
  hasAlternate(cue: string) {
    return this.selectionEnabled && maleCues.has(cue)
  }
  get playing() {
    return this.active
  }
  get muted() {
    return this.audio.muted
  }
  set muted(value: boolean) {
    this.audio.muted = value
    if (value) this.stop()
  }
  stop() {
    this.sequence++
    this.active = ''
    this.audio.pause()
    this.audio.onended = null
  }
  play(cue: string) {
    this.stop()
    if (this.muted || pending.has(cue)) return
    const key = this.sequence
    this.active = cue
    const folder = this.voice === 'male' && this.hasAlternate(cue) ? 'male/' : ''
    this.audio.src = import.meta.env.BASE_URL + 'voice/' + folder + cue + '.wav'
    const finish = () => {
      if (this.sequence === key) this.active = ''
    }
    this.audio.onended = finish
    void this.audio.play().catch(finish)
  }
}
