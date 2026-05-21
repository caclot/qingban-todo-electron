import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { PNG } from 'pngjs'
import pngToIco from 'png-to-ico'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'build')
await fs.mkdir(outDir, { recursive: true })

const size = 256
const png = new PNG({ width: size, height: size })

function setPx(x, y, r, g, b, a) {
  const i = (size * y + x) << 2
  png.data[i] = r
  png.data[i + 1] = g
  png.data[i + 2] = b
  png.data[i + 3] = a
}

function inRoundRect(x, y, r) {
  const w = size
  const h = size
  const rx = x < r ? r - x : x >= w - r ? x - (w - r - 1) : 0
  const ry = y < r ? r - y : y >= h - r ? y - (h - r - 1) : 0
  return rx === 0 || ry === 0 || rx * rx + ry * ry <= r * r
}

const radius = 54
for (let y = 0; y < size; y += 1) {
  for (let x = 0; x < size; x += 1) {
    if (!inRoundRect(x, y, radius)) {
      setPx(x, y, 0, 0, 0, 0)
      continue
    }
    const t = y / (size - 1)
    const r = Math.round(255 * (0.92 - 0.12 * t))
    const g = Math.round(138 * (0.92 + 0.08 * t))
    const b = Math.round(0 + 36 * t)
    setPx(x, y, r, g, b, 255)
  }
}

function drawLine(x0, y0, x1, y1, w) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.max(1, Math.hypot(dx, dy))
  const steps = Math.ceil(len * 1.4)
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const x = x0 + dx * t
    const y = y0 + dy * t
    for (let oy = -w; oy <= w; oy += 1) {
      for (let ox = -w; ox <= w; ox += 1) {
        const px = Math.round(x + ox)
        const py = Math.round(y + oy)
        if (px < 0 || py < 0 || px >= size || py >= size) continue
        if (!inRoundRect(px, py, radius)) continue
        const d = ox * ox + oy * oy
        if (d > w * w) continue
        setPx(px, py, 255, 255, 255, 235)
      }
    }
  }
}

drawLine(70, 138, 112, 182, 9)
drawLine(112, 182, 192, 96, 9)

const pngPath = path.join(outDir, 'icon.png')
await fs.writeFile(pngPath, PNG.sync.write(png))
const icoBuf = await pngToIco(pngPath)
await fs.writeFile(path.join(outDir, 'icon.ico'), icoBuf)

