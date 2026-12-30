import './style.css'
import './galaxy.css'
import {
  createIcons,
  createElement,
  Volume2,
  VolumeX,
  Check,
  Speech,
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
  House,
  Orbit,
  type IconNode,
} from 'lucide'
import { createWorld } from './world'
import { definition, planets, isRedDwarf, type PlanetId } from './planets'
import { factIndex } from './logic'
import { Narrator } from './narration'
import { systems, systemIds, type SystemId, type View } from './sol'

const el = (id: string) => document.getElementById(id)!
const canvas = el('space') as HTMLCanvasElement
const loading = el('loading')
const voice = new Narrator()
createIcons({
  icons: {
    Volume2,
    Check,
    Speech,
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
    House,
    Orbit,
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
  // A second finger cancels the whole tap, even if it landed on the canvas.
  const touches = new Set<number>()
  let multi = false
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch') return
      touches.add(event.pointerId)
      multi = touches.size > 1
    },
    true,
  )
  for (const type of ['pointerup', 'pointercancel'] as const)
    document.addEventListener(type, (e) => touches.delete(e.pointerId), true)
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
      if (!multi) button.click()
    })
    button.addEventListener(
      'click',
      (event) => {
        if (event instanceof PointerEvent && event.pointerType === 'touch') {
          // The pointerup click already ran native actions such as toggling a popover.
          event.preventDefault()
          event.stopImmediatePropagation()
        }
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
  let failedSystem: SystemId | undefined
  let locationId: SystemId | undefined = 'sol'
  const selected = () => planets[current!]
  const markers = new Map<PlanetId, HTMLButtonElement>()
  const template = el('marker') as HTMLTemplateElement
  for (const key of systemIds) {
    const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement
    const { name, star } = systems[key]
    button.id = 'to-' + key
    button.classList.add('star')
    button.classList.toggle('red', isRedDwarf(star.destination!))
    button.querySelector('.tag')!.textContent = key === 'sol' ? 'Sol' : star.name
    button.setAttribute('aria-label', 'Visit ' + name)
    button.onclick = () => world.visit(key)
    el('galaxy').append(button)
  }
  for (const { destination, name, kind } of Object.values(systems).flatMap((s) => s.bodies)) {
    if (!destination) continue
    const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement
    button.id = destination
    button.classList.toggle('dwarf', kind === 'dwarf')
    button.classList.toggle('star', kind === 'star')
    button.classList.toggle('red', isRedDwarf(destination))
    button.querySelector('.tag')!.textContent = name
    button.onclick = () => world.navigate(destination)
    el('reserve').append(button)
    markers.set(destination, button)
  }
  const hideGuide = () => {
    el('arrival').hidden = true
    el(view === 'system' ? 'mapGuide' : view === 'galaxy' ? 'galaxyGuide' : 'guide').classList.add(
      'done',
    )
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
    (next, systemId, id, error, trip) => {
      locationId = systemId
      const catalog = systemId && systems[systemId]
      const inGalaxy = next === 'galaxy'
      const inCore = next === 'core'
      if (!inCore && view !== 'core') failedSystem = inGalaxy ? trip : undefined
      const travelling = ['flight', 'jump', 'inbound', 'outbound', 'pullback', 'return'].includes(
        next,
      )
      const main = document.querySelector('main')!
      main.dataset.system = systemId ?? ''
      el('galaxy').hidden = !(
        inGalaxy ||
        next === 'pullback' ||
        next === 'return' ||
        (next === 'jump' && view === 'galaxy')
      )
      el('galaxy').inert = !inGalaxy
      el('coreNote').hidden = !inCore
      el('jumpName').hidden = next !== 'jump'
      if (next === 'jump' && trip) el('jumpName').textContent = systems[trip].name
      if (inGalaxy) el('galaxyGuide').classList.remove('done')
      for (const key of systemIds) {
        const button = el('to-' + key)
        button.setAttribute('aria-current', String(key === systemId))
        button.classList.toggle('current', inGalaxy && key === systemId)
      }
      const arriving = view === 'flight' && next === 'orbit'
      el('skip').hidden = !travelling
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
      main.dataset.view = view
      el('narrator').hidden = !inOrbit || !voice.selectionEnabled
      el('sol').hidden = !inOrbit
      if (catalog) el('sol').setAttribute('aria-label', catalog.name + ' map')
      el('sol').querySelector('span')!.textContent =
        catalog && systemId !== 'sol' ? catalog.star.name : 'Sol System'
      el('milky').hidden = !inSystem
      el('home').hidden = !(inGalaxy || inCore || ((inSystem || inOrbit) && systemId !== 'sol'))
      const kind = catalog?.bodies.find((b) => b.destination === current)?.kind
      const illustrated = current && definition(current).illustrated
      el('worldKind').hidden =
        !inCore && (!inOrbit || !(kind === 'dwarf' || kind === 'star' || illustrated))
      if (inCore) el('worldKind').textContent = 'Supermassive black hole · Artist’s impression'
      if (inOrbit) {
        const type =
          kind === 'star'
            ? isRedDwarf(current!)
              ? 'Red dwarf'
              : 'Star'
            : kind === 'dwarf'
              ? 'Dwarf planet'
              : 'Exoplanet'
        el('worldKind').textContent =
          type + (illustrated || kind === 'star' ? ' · Artist’s impression' : '')
      }
      el('back').hidden = !(inCore || (inSystem && current) || (inGalaxy && systemId))
      el('map').hidden = !(inSystem || pending)
      el('map').inert = pending
      el('notice').hidden = inCore || (!error && !pending && !failedSystem)
      el('retry').hidden = !error && !failedSystem
      el('mapGuide').hidden = !!error || pending
      el('notice').querySelector('span')!.textContent = failedSystem
        ? 'Couldn’t load ' + systems[failedSystem].name + '.'
        : error
          ? 'Couldn’t load ' + planets[error].content.name + '.'
          : 'Getting ready…'
      document.querySelector('aside')!.inert = document.querySelector('footer')!.inert = !inOrbit
      if (inSystem && catalog) {
        el('map').setAttribute('aria-label', catalog.name)
        el('map').querySelector('small')!.textContent = catalog.distance
          ? 'About ' + catalog.distance.toLocaleString('en-US') + ' light-years away · Not to scale'
          : 'Distances simplified'
        for (const [key, button] of markers) {
          const body = catalog.bodies.find((b) => b.destination === key)
          const holder = el(body ? 'map' : 'reserve')
          if (button.parentElement !== holder) holder.append(button)
          if (!body) continue
          button.classList.toggle('current', key === (current ?? catalog.first))
          button.setAttribute(
            'aria-label',
            planets[key].content.name +
              (key === current
                ? ', current location. Return to orbit'
                : body.kind === 'star'
                  ? '. Visit star'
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
      if (inSystem || inOrbit || inGalaxy || inCore) {
        const title = inCore
          ? 'Sagittarius A*'
          : inGalaxy
            ? 'Milky Way'
            : inSystem
              ? catalog!.name
              : selected().content.name
        main.classList.toggle('wide-title', title.length > 12)
        el('title').textContent = title
        document.title = title + ' • PlanetHunt'
        canvas.setAttribute(
          'aria-label',
          inCore
            ? 'Sagittarius A*. Drag to turn and tilt the disk of hot gas.'
            : inGalaxy
              ? 'Milky Way. Drag to spin. Choose a star or Sagittarius A*.'
              : inSystem
                ? title + '. Drag to spin. Choose a destination.'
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
  el('milky').onclick = world.openGalaxy
  el('sagittarius').onclick = () => world.focusCore(true)
  el('home').onclick = () => {
    if (view === 'core') world.focusCore(false)
    if (view === 'orbit') dismiss()
    world.visit('sol')
  }
  el('retry').onclick = () => (failedSystem ? world.visit(failedSystem) : world.navigate(failed))
  el('back').onclick = () => {
    if (view === 'core') world.focusCore(false)
    else if (view === 'system') world.navigate()
    else if (view === 'galaxy' && locationId) world.visit(locationId)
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
  function currentCue() {
    if (state === 'fact') return selected().content.facts[index].cue
    if (state === 'search') return selected().content.challenge.cue
    if (state === 'won') return selected().content.success.cue
  }
  if (voice.selectionEnabled) {
    const choices = ['female', 'male'] as const
    function showSelection() {
      for (const choice of choices)
        el(choice).setAttribute('aria-pressed', String(voice.voice === choice))
      el('narrator').setAttribute('aria-label', 'Choose narrator, currently ' + voice.voice)
    }
    showSelection()
    for (const choice of choices) {
      el(choice).onclick = () => {
        voice.voice = choice
        showSelection()
        el('voices').hidePopover()
        const cue = currentCue()
        if (cue && voice.hasAlternate(cue)) voice.play(cue)
      }
    }
  }
  el('sound').onclick = () => {
    voice.muted = !voice.muted
    el('sound').setAttribute('aria-pressed', String(voice.muted))
    setIcon(
      'sound',
      voice.muted ? VolumeX : Volume2,
      voice.muted ? 'Unmute narration' : 'Mute narration',
    )
    const cue = currentCue()
    if (!voice.muted && cue) voice.play(cue)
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
    if (voice.selectionEnabled && el('voices').matches(':popover-open')) return
    if (view !== 'orbit') {
      if (e.key === 'Escape') {
        if (!el('skip').hidden) el('skip').click()
        else if (!el('back').hidden) el('back').click()
      }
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
