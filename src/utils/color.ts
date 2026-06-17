import type { RGBA, HSLA } from '@/types'

export function hexToRgba(hex: string): RGBA {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})?$/i.exec(hex)
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
        a: result[4] ? parseInt(result[4], 16) / 255 : 1
      }
    : { r: 0, g: 0, b: 0, a: 1 }
}

export function rgbaToHex(r: number, g: number, b: number, a: number = 1): string {
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`
  return a < 1 ? `${hex}${toHex(a * 255)}` : hex
}

export function rgbaToHsla(r: number, g: number, b: number, a: number = 1): HSLA {
  r /= 255
  g /= 255
  b /= 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6
        break
      case g:
        h = ((b - r) / d + 2) / 6
        break
      case b:
        h = ((r - g) / d + 4) / 6
        break
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100, a }
}

export function hslaToRgba(h: number, s: number, l: number, a: number = 1): RGBA {
  h /= 360
  s /= 100
  l /= 100

  let r: number, g: number, b: number

  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
    a
  }
}

export function parseColor(input: string): RGBA | null {
  const hexMatch = /^#([a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.exec(input.trim())
  if (hexMatch) {
    let hex = hexMatch[1]
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('')
    }
    return hexToRgba(`#${hex}`)
  }

  const rgbaMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/i.exec(input.trim())
  if (rgbaMatch) {
    return {
      r: Math.min(255, Math.max(0, parseInt(rgbaMatch[1]))),
      g: Math.min(255, Math.max(0, parseInt(rgbaMatch[2]))),
      b: Math.min(255, Math.max(0, parseInt(rgbaMatch[3]))),
      a: rgbaMatch[4] ? parseFloat(rgbaMatch[4]) : 1
    }
  }

  const hslaMatch = /^hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%\s*(?:,\s*([\d.]+))?\s*\)$/i.exec(input.trim())
  if (hslaMatch) {
    return hslaToRgba(
      parseInt(hslaMatch[1]),
      parseInt(hslaMatch[2]),
      parseInt(hslaMatch[3]),
      hslaMatch[4] ? parseFloat(hslaMatch[4]) : 1
    )
  }

  return null
}

export function colorsEqual(c1: RGBA, c2: RGBA, tolerance: number = 0): boolean {
  return (
    Math.abs(c1.r - c2.r) <= tolerance &&
    Math.abs(c1.g - c2.g) <= tolerance &&
    Math.abs(c1.b - c2.b) <= tolerance &&
    Math.abs(c1.a - c2.a) <= tolerance
  )
}

export function rgbaToString(color: RGBA): string {
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`
}

export function getPixelFromImageData(imageData: ImageData, x: number, y: number): RGBA {
  const index = (y * imageData.width + x) * 4
  return {
    r: imageData.data[index],
    g: imageData.data[index + 1],
    b: imageData.data[index + 2],
    a: imageData.data[index + 3] / 255
  }
}

export function setPixelInImageData(imageData: ImageData, x: number, y: number, color: RGBA): void {
  const index = (y * imageData.width + x) * 4
  imageData.data[index] = color.r
  imageData.data[index + 1] = color.g
  imageData.data[index + 2] = color.b
  imageData.data[index + 3] = Math.round(color.a * 255)
}

export function createEmptyImageData(width: number, height: number): ImageData {
  return new ImageData(new Uint8ClampedArray(width * height * 4), width, height)
}

export function copyImageData(source: ImageData): ImageData {
  return new ImageData(new Uint8ClampedArray(source.data), source.width, source.height)
}

export function blendColors(bg: RGBA, fg: RGBA): RGBA {
  if (fg.a === 0) return bg
  if (fg.a === 1) return fg

  const outA = fg.a + bg.a * (1 - fg.a)
  if (outA === 0) return { r: 0, g: 0, b: 0, a: 0 }

  return {
    r: Math.round((fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / outA),
    g: Math.round((fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / outA),
    b: Math.round((fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / outA),
    a: outA
  }
}
