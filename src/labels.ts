// All coordinates in CSS pixels. Work from the projected spheres rather than
// reading the DOM during a spin, and reserve space for every touch target.
export type Marker = { x: number; y: number; radius: number; name: string }
type Box = { x: number; y: number; w: number; h: number }

export function mapLabels(
  markers: Marker[],
  width: number,
  height: number,
  center: number,
  galaxy?: { font: number },
) {
  const font =
    galaxy?.font ?? Math.min(24, Math.max(width < 500 ? 12 : 14, Math.min(width, height) * 0.025))
  const occupied: Box[] = markers.map(({ x, y, radius }) => ({
    x,
    y,
    w: radius,
    h: radius,
  }))
  const top =
    width / height <= 0.9
      ? galaxy
        ? Math.max(116, 0.15 * height + font * 1.9)
        : 0.18 * height + font * 1.9
      : height <= 540
        ? 67
        : Math.max(82, height * 0.115)
  const bottom = height - (width <= (galaxy ? 860 : 600) ? 51 : Math.max(45, height * 0.07))
  return markers.map(({ x, y, name, radius }) => {
    const w =
      Math.ceil(
        (name.length * 0.61 + (galaxy ? (font === 12 ? 0.85 : 1.65) : width < 500 ? 0.95 : 1.45)) *
          font,
      ) / 2
    const h = Math.ceil(galaxy ? font * 1.48 + 2 : font * 1.3 + 4) / 2
    const dy = (radius + h + (galaxy ? 10 : 5)) * (y < center ? -1 : 1)
    const dx = (radius + w + 5) * (x < width / 2 ? -1 : 1)
    let best = Infinity
    const tag = { x, y, w, h }
    for (const [ox, oy] of [
      [0, dy],
      [0, -dy],
      [dx, 0],
      [-dx, 0],
      [w * 0.72, dy],
      [-w * 0.72, dy],
      [w * 0.72, -dy],
      [-w * 0.72, -dy],
      ...[1, -1].flatMap((sign) =>
        [0.5, -0.5, 1, -1].flatMap((t) => [
          [t * w, sign * dy],
          [sign * dx, t * dy],
        ]),
      ),
      // On narrow screens try a tighter gap before accepting overlap.
      ...[1, -1].flatMap((sign) =>
        [0, 0.5, -0.5, 1, -1].flatMap((t) => [
          [w * t, sign * (radius + h + 2)],
          [sign * (radius + w + 2), t * dy],
        ]),
      ),
    ]) {
      const tx = Math.max(w + 3, Math.min(width - w - 3, x + ox)),
        ty = y + oy
      const overlap = (box: Box) =>
        Math.max(0, w + box.w + 3 - Math.abs(tx - box.x)) *
        Math.max(0, h + box.h + 3 - Math.abs(ty - box.y))
      const clipped = Math.max(0, top + h - ty, ty + h - bottom)
      const score = occupied.reduce((sum, box) => sum + overlap(box), clipped * 2 * w)
      if (score < best) {
        best = score
        tag.x = tx
        tag.y = ty
        if (!score) break
      }
    }
    occupied.push(tag)
    return tag
  })
}
