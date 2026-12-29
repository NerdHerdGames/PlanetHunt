/* global document */
// Compare the center of the rendered scene, away from the HUD and debug text.
export async function sampleScene(page) {
  const png = await page.screenshot()
  return page.evaluate(
    async (src) => {
      const img = document.createElement('img')
      img.src = src
      await img.decode()
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(img, 0, 0, 64, 64)
      return Array.from(ctx.getImageData(16, 16, 32, 32).data)
    },
    'data:image/png;base64,' + png.toString('base64'),
  )
}

export function meanChange(before, after) {
  return before.reduce((sum, c, i) => sum + Math.abs(c - after[i]), 0) / before.length
}
