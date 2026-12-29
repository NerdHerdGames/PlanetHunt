import { Vector3 } from 'three'
export const minZoom = 0.72,
  maxZoom = 1.64
export function zoom(value: number) {
  return Math.min(maxZoom, Math.max(minZoom, value))
}

export function framing(width: number, height: number) {
  const portrait = width / height <= 0.9
  // Reserve space for lower controls and the title, including on short browsers.
  const diameter = portrait
    ? Math.min(width * 0.91, height * 0.445)
    : Math.min(height * 0.652, height - 155, width * 0.77)
  return {
    diameter: Math.max(80, diameter),
    center: portrait ? 0.464 : height <= 540 ? 0.49 : 0.468,
  }
}

export function factIndex(current: number, replaying: boolean, total: number) {
  return replaying ? current : (current + 1) % total
}

// A real city sample has to be on the unlit side AND near the middle of the projected globe.
export function findLights(sites: Vector3[], sun: Vector3, eye: Vector3, limit: number) {
  let best: Vector3 | undefined
  let score = limit
  for (const site of sites) {
    const facing = site.dot(eye)
    if (facing > score && site.dot(sun) < -0.12) {
      best = site
      score = facing
    }
  }
  return best
}

export function citySamples(image: HTMLImageElement) {
  const sample = document.createElement('canvas')
  sample.width = 512
  sample.height = 256
  const ctx = sample.getContext('2d')!
  ctx.drawImage(image, 0, 0, 512, 256)
  const bytes = ctx.getImageData(0, 0, 512, 256).data
  const sites: Vector3[] = []
  for (let y = 35; y < 221; y += 2) {
    for (let x = 0; x < 512; x += 2) {
      if (bytes[4 * (512 * y + x)] < 68) continue
      const lon = ((x + 0.5) * Math.PI) / 256,
        lat = ((y + 0.5) * Math.PI) / 256
      sites.push(
        new Vector3(-Math.cos(lon) * Math.sin(lat), Math.cos(lat), Math.sin(lon) * Math.sin(lat)),
      )
    }
  }
  return sites
}
