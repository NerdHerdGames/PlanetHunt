import queue from '../docs/voice-lines-to-generate.json'

const pending = new Set(queue.map((line: { cue: string }) => line.cue))

export class Narrator {
  private sequence = 0
  private active = ''
  constructor(private readonly audio = new Audio()) {}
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
    this.audio.src = import.meta.env.BASE_URL + 'voice/' + cue + '.wav'
    const finish = () => {
      if (this.sequence === key) this.active = ''
    }
    this.audio.onended = finish
    void this.audio.play().catch(finish)
  }
}
