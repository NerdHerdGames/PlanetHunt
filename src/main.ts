import './style.css'
import {
  createIcons,
  createElement,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Plus,
  Minus,
  RotateCcw,
  AudioLines,
  Search,
  MoveHorizontal,
  X,
  Earth,
  Waves,
  SunMoon,
  Stars,
  CircleCheck,
  Hand,
  ArrowLeft,
  type IconNode,
} from 'lucide'
import { createWorld } from './world'
import earth from './earth.json'
import { factIndex } from './logic'
import { Narrator } from './narration'
import type { View } from './sol'

const el = (id: string) => document.getElementById(id)!
const canvas = el('space') as HTMLCanvasElement
const loading = el('loading')
const voice = new Narrator()
createIcons({
  icons: {
    Volume2,
    Maximize,
    Plus,
    Minus,
    RotateCcw,
    AudioLines,
    Search,
    MoveHorizontal,
    X,
    ArrowLeft,
  },
})
function setIcon(id: string, icon: IconNode, label: string) {
  const button = el(id)
  button.querySelector('svg')?.replaceWith(createElement(icon))
  button.title = label
  button.setAttribute('aria-label', label)
}
function failure(message: string) {
  loading.hidden = false
  const retry = document.createElement('button')
  retry.textContent = 'Try again'
  retry.onclick = () => location.reload()
  loading.replaceChildren(message, retry)
}
// A browser can swallow the first synthetic click after a quick touch drag.
// Keep native click handling for keyboard, mouse and assistive technology.
function enableTouchButtons() {
  for (const button of document.querySelectorAll('button')) {
    let press: PointerEvent | undefined
    button.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return
      press = event
      button.setPointerCapture(event.pointerId)
    })
    button.addEventListener('pointermove', (event) => {
      if (
        press?.pointerId === event.pointerId &&
        Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 14
      )
        press = undefined
    })
    button.addEventListener('pointercancel', () => {
      press = undefined
    })
    button.addEventListener('pointerup', (event) => {
      if (press?.pointerId !== event.pointerId) return
      press = undefined
      button.click()
    })
    button.addEventListener(
      'click',
      (event) => {
        if (event instanceof PointerEvent && event.pointerType === 'touch')
          event.stopImmediatePropagation()
      },
      true,
    )
  }
}
async function launch() {
  let index = -1
  let state: 'idle' | 'fact' | 'search' | 'won' = 'idle'
  let view: View = 'earth'
  const hideGuide = () => el(view === 'system' ? 'mapGuide' : 'guide').classList.add('done')
  function tell(line: { cue: string; text: string }, icon: IconNode) {
    el('message').hidden = false
    el('guide').hidden = true
    el('symbol').replaceChildren(createElement(icon))
    el('caption').textContent = line.text
    voice.play(line.cue)
  }
  function huntLabel(text: string, icon: IconNode) {
    setIcon('hunt', icon, text)
    el('hunt').querySelector('span')!.textContent = text
    el('hunt').classList.toggle('won', state === 'won')
  }
  function celebrate() {
    state = 'won'
    huntLabel('Play again', CircleCheck)
    tell(earth.success, Stars)
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    voice.stop()
    failure('Restoring Earth…')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const world = await createWorld(
    canvas,
    el('message'),
    hideGuide,
    celebrate,
    el('earth'),
    (next) => {
      view = next
      const inOrbit = view === 'earth',
        inSystem = view === 'system'
      document.querySelector('main')!.dataset.view = view
      el('sol').hidden = !inOrbit
      el('back').hidden = el('map').hidden = !inSystem
      document.querySelector('aside')!.inert = document.querySelector('footer')!.inert = !inOrbit
      if (inSystem || inOrbit) {
        const title = inSystem ? 'Sol System' : 'Earth'
        el('title').textContent = title
        document.title = title + ' • PlanetHunt'
        canvas.setAttribute(
          'aria-label',
          inSystem
            ? 'Sol System. Drag to spin. Select Earth to return.'
            : 'Earth. Drag to spin, or use the arrow keys.',
        )
        if (inSystem) el('mapGuide').classList.remove('done')
      }
    },
  )
  enableTouchButtons()
  loading.hidden = true
  function dismiss() {
    world.stopSearch()
    voice.stop()
    state = 'idle'
    el('message').hidden = true
    el('guide').hidden = false
    huntLabel('Find lights', Search)
  }
  el('dismiss').onclick = dismiss
  el('sol').onclick = () => {
    if (view !== 'earth') return
    dismiss()
    world.navigate()
  }
  el('earth').onclick = el('back').onclick = () => {
    if (view === 'system') world.navigate()
  }
  el('facts').onclick = () => {
    const replay = state === 'fact' && !!voice.playing
    dismiss()
    index = factIndex(index, replay, earth.facts.length)
    state = 'fact'
    tell(earth.facts[index], [Earth, Waves, SunMoon][index])
  }
  el('hunt').onclick = () => {
    if (state === 'search') {
      world.pointToLights()
      return
    }
    if (state === 'won') world.reset()
    state = 'search'
    huntLabel('Show me', Hand)
    world.startSearch()
    tell(earth.challenge, Search)
  }
  el('closer').onclick = () => world.zoomBy(1.22)
  el('farther').onclick = () => world.zoomBy(1 / 1.22)
  el('reset').onclick = () => {
    dismiss()
    world.reset()
    el('guide').classList.remove('done')
  }
  el('sound').onclick = () => {
    voice.muted = !voice.muted
    el('sound').setAttribute('aria-pressed', String(voice.muted))
    setIcon(
      'sound',
      voice.muted ? VolumeX : Volume2,
      voice.muted ? 'Unmute narration' : 'Mute narration',
    )
    if (!voice.muted) {
      if (state === 'fact') voice.play(earth.facts[index].cue)
      if (state === 'search') voice.play('find')
      if (state === 'won') voice.play('found')
    }
  }
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      el('full').hidden = true
    }
  }
  document.onfullscreenchange = () =>
    setIcon(
      'full',
      document.fullscreenElement ? Minimize : Maximize,
      document.fullscreenElement ? 'Exit full screen' : 'Full screen',
    )
  document.onvisibilitychange = () => {
    if (document.hidden) voice.stop()
  }
  document.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (view !== 'earth') {
      if (view === 'system' && e.key === 'Escape') world.navigate()
      return
    }
    switch (e.key) {
      case 'ArrowLeft':
        world.nudge(-0.2, 0)
        break
      case 'ArrowRight':
        world.nudge(0.2, 0)
        break
      case 'ArrowUp':
        world.nudge(0, -0.18)
        break
      case 'ArrowDown':
        world.nudge(0, 0.18)
        break
      case '+':
      case '=':
        world.zoomBy(1.22)
        break
      case '-':
        world.zoomBy(1 / 1.22)
        break
      case 'Home':
        el('reset').click()
        break
      case 'Escape':
        dismiss()
        break
      default:
        return
    }
    e.preventDefault()
  }
  window.addEventListener('pagehide', (e) => {
    voice.stop()
    if (!e.persisted) world.dispose()
  })
}
launch().catch((e) => {
  console.error(e)
  failure(e.message)
})
