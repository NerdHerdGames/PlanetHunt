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
  Stars,
  CircleCheck,
  Hand,
  ArrowLeft,
  FastForward,
  type IconNode,
} from 'lucide'
import { createWorld } from './world'
import { definition, planets, type PlanetId } from './planets'
import { factIndex } from './logic'
import { Narrator } from './narration'
import { sol, type View } from './sol'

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
    FastForward,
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
  let view: View = 'system'
  let current: PlanetId | undefined
  let failed: PlanetId | undefined
  const selected = () => planets[current!]
  const markers = new Map<PlanetId, HTMLButtonElement>()
  const template = el('marker') as HTMLTemplateElement
  for (const { destination, name, kind } of sol) {
    if (!destination) continue
    const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement
    button.id = destination
    button.classList.toggle('dwarf', kind === 'dwarf')
    button.classList.toggle('star', kind === 'star')
    button.querySelector('.tag')!.textContent = name
    button.onclick = () => world.navigate(destination)
    el('map').append(button)
    markers.set(destination, button)
  }
  const hideGuide = () => {
    el('arrival').hidden = true
    el(view === 'system' ? 'mapGuide' : 'guide').classList.add('done')
  }
  function tell(line: { cue: string; text: string }, icon: IconNode) {
    el('arrival').hidden = true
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
    tell(selected().content.success, Stars)
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    voice.stop()
    failure('Restoring the view…')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const world = await createWorld(
    canvas,
    el('message'),
    hideGuide,
    celebrate,
    markers,
    (next, id, error) => {
      const arriving = view === 'flight' && next === 'orbit'
      el('skip').hidden = next !== 'flight'
      el('skip').querySelector('span')!.textContent = 'Skip'
      el('arrival').hidden = !arriving
      el('guide').hidden = arriving
      if (id !== current) {
        current = id
        index = -1
        el('guide').classList.remove('done')
      }
      view = next
      failed = error
      const inOrbit = view === 'orbit',
        inSystem = view === 'system',
        pending = view === 'loading'
      document.querySelector('main')!.dataset.view = view
      el('sol').hidden = !inOrbit
      const dwarf =
        inOrbit &&
        current &&
        sol.some((body) => body.destination === current && body.kind === 'dwarf')
      el('worldKind').hidden = !dwarf && !(inOrbit && current === 'sun')
      if (inOrbit && current === 'sun') el('worldKind').textContent = 'Star · Artist’s impression'
      else if (dwarf)
        el('worldKind').textContent = definition(current!).illustrated
          ? 'Dwarf planet · Artist’s impression'
          : 'Dwarf planet'
      el('back').hidden = !inSystem || !current
      el('map').hidden = !(inSystem || pending)
      el('map').inert = pending
      el('notice').hidden = !error && !pending
      el('retry').hidden = !error
      el('mapGuide').hidden = !!error || pending
      el('notice').querySelector('span')!.textContent = error
        ? 'Couldn’t load ' + planets[error].content.name + '.'
        : 'Getting ready…'
      document.querySelector('aside')!.inert = document.querySelector('footer')!.inert = !inOrbit
      if (inSystem) {
        for (const [key, button] of markers) {
          button.classList.toggle('current', key === (current ?? 'earth'))
          button.setAttribute(
            'aria-label',
            planets[key].content.name +
              (key === current
                ? ', current location. Return to orbit'
                : key === 'sun'
                  ? '. Visit our star'
                  : button.classList.contains('dwarf')
                    ? '. Visit dwarf planet'
                    : '. Visit planet'),
          )
        }
      }
      if (inOrbit) {
        if (arriving) el('arrival').textContent = selected().content.arrival
        el('facts').querySelector('span')!.textContent = selected().content.name + ' facts'
        el('facts').classList.toggle('long-name', selected().content.name.length > 7)
        huntLabel(selected().hunt, Search)
      }
      if (inSystem || inOrbit) {
        const title = inSystem ? 'Sol System' : selected().content.name
        el('title').textContent = title
        document.title = title + ' • PlanetHunt'
        canvas.setAttribute(
          'aria-label',
          inSystem
            ? 'Sol System. Drag to spin. Select the Sun, a planet or a dwarf planet to visit.'
            : title + '. Drag to spin, or use the arrow keys.',
        )
        if (inSystem) el('mapGuide').classList.remove('done')
      }
    },
  )
  enableTouchButtons()
  loading.hidden = true
  function dismiss() {
    el('arrival').hidden = true
    world.stopSearch()
    voice.stop()
    state = 'idle'
    el('message').hidden = true
    el('guide').hidden = false
    huntLabel(selected().hunt, Search)
  }
  el('dismiss').onclick = dismiss
  el('skip').onclick = () => {
    world.skip()
    el('skip').querySelector('span')!.textContent = 'Arriving…'
  }
  el('sol').onclick = () => {
    if (view !== 'orbit') return
    dismiss()
    world.navigate()
  }
  el('retry').onclick = () => world.navigate(failed)
  el('back').onclick = () => {
    if (view === 'system') world.navigate()
  }
  el('facts').onclick = () => {
    const replay = state === 'fact' && !!voice.playing
    dismiss()
    index = factIndex(index, replay, selected().content.facts.length)
    state = 'fact'
    tell(selected().content.facts[index], selected().icons[index])
  }
  el('hunt').onclick = () => {
    if (state === 'search') {
      world.guide()
      return
    }
    if (state === 'won') world.reset()
    state = 'search'
    huntLabel('Show me', Hand)
    world.startSearch()
    tell(selected().content.challenge, Search)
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
      if (state === 'fact') voice.play(selected().content.facts[index].cue)
      if (state === 'search') voice.play(selected().content.challenge.cue)
      if (state === 'won') voice.play(selected().content.success.cue)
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
    if (view !== 'orbit') {
      if (view === 'flight' && e.key === 'Escape') el('skip').click()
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
