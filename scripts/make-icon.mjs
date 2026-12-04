import { deflateSync, crc32 } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SIZE = 1024
const PAPER = [243, 238, 228]
const SEAL = [179, 49, 43]

const px = new Uint8Array(SIZE * SIZE * 4)
const put = (x, y, [r, g, b]) => {
  const i = (y * SIZE + x) * 4
  px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255
}

for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) put(x, y, PAPER)

const X0 = 232, Y0 = 232, SIDE = 560, R = 96
for (let y = Y0; y < Y0 + SIDE; y++) {
  for (let x = X0; x < X0 + SIDE; x++) {
    const dx = Math.max(X0 + R - x, 0, x - (X0 + SIDE - 1 - R))
    const dy = Math.max(Y0 + R - y, 0, y - (Y0 + SIDE - 1 - R))
    if (dx * dx + dy * dy <= R * R) put(x, y, SEAL)
  }
}

for (const top of [372, 484, 596]) {
  for (let y = top; y < top + 56; y++) for (let x = 332; x < 332 + 360; x++) put(x, y, PAPER)
}

const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body) >>> 0)
  return Buffer.concat([len, body, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6

const stride = SIZE * 4 + 1
const raw = Buffer.alloc(stride * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * stride] = 0
  Buffer.from(px.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * stride + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src-tauri/icons/source.png')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, png)
console.log('written', out)
