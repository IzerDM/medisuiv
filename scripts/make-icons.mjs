// Generates the app icon (medical cross) without any external dependency:
//   resources/icon.png (256x256) and build/icon.ico (16..256).
// Run: node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG = [2, 132, 199] // sky-600
const FG = [255, 255, 255]

function inRoundedRect(x, y, size, r) {
  const cx = Math.min(Math.max(x, r), size - r)
  const cy = Math.min(Math.max(y, r), size - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function inCross(x, y, size) {
  const c = size / 2
  const arm = size * 0.115 // half width of an arm
  const len = size * 0.3 // half length
  const rr = size * 0.04 // corner rounding of the arms
  const inBar = (hx, hy) => {
    const dx = Math.abs(x - c), dy = Math.abs(y - c)
    if (dx > hx || dy > hy) return false
    const ex = dx - (hx - rr), ey = dy - (hy - rr)
    return !(ex > 0 && ey > 0 && ex * ex + ey * ey > rr * rr)
  }
  return inBar(arm, len) || inBar(len, arm)
}

function render(size) {
  const ss = 4
  const px = Buffer.alloc(size * size * 4)
  const r = size * 0.22
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0, fg = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const fx = x + (sx + 0.5) / ss, fy = y + (sy + 0.5) / ss
          if (inRoundedRect(fx, fy, size, r)) {
            if (inCross(fx, fy, size)) fg++
            else bg++
          }
        }
      }
      const total = ss * ss
      const a = (bg + fg) / total
      const i = (y * size + x) * 4
      if (a === 0) continue
      const t = fg / (bg + fg)
      px[i] = Math.round(BG[0] * (1 - t) + FG[0] * t)
      px[i + 1] = Math.round(BG[1] * (1 - t) + FG[1] * t)
      px[i + 2] = Math.round(BG[2] * (1 - t) + FG[2] * t)
      px[i + 3] = Math.round(a * 255)
    }
  }
  return px
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size) {
  const px = render(size)
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function ico(sizes) {
  const images = sizes.map((s) => png(s))
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  const dir = Buffer.alloc(16 * sizes.length)
  let offset = 6 + dir.length
  sizes.forEach((s, i) => {
    const o = i * 16
    dir[o] = s >= 256 ? 0 : s
    dir[o + 1] = s >= 256 ? 0 : s
    dir.writeUInt16LE(1, o + 4)
    dir.writeUInt16LE(32, o + 6)
    dir.writeUInt32LE(images[i].length, o + 8)
    dir.writeUInt32LE(offset, o + 12)
    offset += images[i].length
  })
  return Buffer.concat([header, dir, ...images])
}

mkdirSync('resources', { recursive: true })
mkdirSync('build', { recursive: true })
writeFileSync('resources/icon.png', png(256))
writeFileSync('resources/tray.png', png(32))
writeFileSync('build/icon.ico', ico([16, 24, 32, 48, 64, 128, 256]))
console.log('Icons written: resources/icon.png, resources/tray.png, build/icon.ico')
