import * as THREE from 'three'

/**
 * Generates a crisp architectural window grid texture on an offscreen canvas.
 * Shared across instanced building facades so thousands of buildings stay rich
 * at almost zero GPU cost.
 */
export function createFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  // Bright base so instanceColor tints cleanly.
  ctx.fillStyle = '#e9f0f2'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Subtle vertical pilasters
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  for (let x = 0; x < 128; x += 32) {
    ctx.fillRect(x, 0, 3, canvas.height)
  }

  // Floors & glowing/tinted windows
  const cols = 4
  const rows = 10
  const padX = 6
  const padY = 5
  const cellW = canvas.width / cols
  const cellH = canvas.height / rows

  for (let r = 0; r < rows; r++) {
    // Subtle floor band
    ctx.fillStyle = 'rgba(18, 62, 74, 0.08)'
    ctx.fillRect(0, r * cellH, canvas.width, 2)

    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 13) % 5 === 0
      const warm = (r * 3 + c * 5) % 9 === 0
      if (warm) {
        ctx.fillStyle = '#fff0be'
      } else if (lit) {
        ctx.fillStyle = '#cbe7ee'
      } else {
        ctx.fillStyle = '#7b99a3'
      }
      ctx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2)
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(1, 1)
  texture.needsUpdate = true
  return texture
}

/** Simple asphalt + subtle speckle texture for roads. */
export function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#38464c'
  ctx.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 160; i++) {
    const x = (i * 37) % 64
    const y = (i * 53) % 64
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'
    ctx.fillRect(x, y, 2, 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(8, 8)
  tex.needsUpdate = true
  return tex
}
