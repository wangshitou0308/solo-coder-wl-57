import type { RGBA } from '@/types'

interface ColorBox {
  rMin: number
  rMax: number
  gMin: number
  gMax: number
  bMin: number
  bMax: number
  pixels: RGBA[]
}

function getLongestAxis(box: ColorBox): 'r' | 'g' | 'b' {
  const rRange = box.rMax - box.rMin
  const gRange = box.gMax - box.gMin
  const bRange = box.bMax - box.bMin

  if (rRange >= gRange && rRange >= bRange) return 'r'
  if (gRange >= rRange && gRange >= bRange) return 'g'
  return 'b'
}

function getAverageColor(box: ColorBox): RGBA {
  let r = 0
  let g = 0
  let b = 0
  let a = 0

  for (const pixel of box.pixels) {
    r += pixel.r
    g += pixel.g
    b += pixel.b
    a += pixel.a
  }

  const count = box.pixels.length
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count),
    a: Math.round(a / count)
  }
}

function createBox(pixels: RGBA[]): ColorBox {
  let rMin = 255
  let rMax = 0
  let gMin = 255
  let gMax = 0
  let bMin = 255
  let bMax = 0

  for (const pixel of pixels) {
    if (pixel.a === 0) continue
    rMin = Math.min(rMin, pixel.r)
    rMax = Math.max(rMax, pixel.r)
    gMin = Math.min(gMin, pixel.g)
    gMax = Math.max(gMax, pixel.g)
    bMin = Math.min(bMin, pixel.b)
    bMax = Math.max(bMax, pixel.b)
  }

  return { rMin, rMax, gMin, gMax, bMin, bMax, pixels }
}

function splitBox(box: ColorBox): [ColorBox, ColorBox] | null {
  if (box.pixels.length < 2) return null

  const axis = getLongestAxis(box)
  const sortedPixels = [...box.pixels].sort((a, b) => a[axis] - b[axis])
  const median = Math.floor(sortedPixels.length / 2)

  const leftPixels = sortedPixels.slice(0, median)
  const rightPixels = sortedPixels.slice(median)

  if (leftPixels.length === 0 || rightPixels.length === 0) return null

  return [createBox(leftPixels), createBox(rightPixels)]
}

export function medianCutQuantize(
  pixels: RGBA[],
  colorCount: number
): { palette: RGBA[]; transparentIndex: number | null } {
  const opaquePixels = pixels.filter(p => p.a > 0)
  const hasTransparent = pixels.some(p => p.a === 0)

  if (opaquePixels.length === 0) {
    return {
      palette: hasTransparent ? [{ r: 0, g: 0, b: 0, a: 0 }] : [],
      transparentIndex: hasTransparent ? 0 : null
    }
  }

  const initialBox = createBox(opaquePixels)
  const boxes: ColorBox[] = [initialBox]

  while (boxes.length < colorCount - (hasTransparent ? 1 : 0)) {
    let largestBoxIndex = 0
    let largestSize = 0

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i]
      const size =
        (box.rMax - box.rMin) * (box.gMax - box.gMin) * (box.bMax - box.bMin)
      if (size > largestSize) {
        largestSize = size
        largestBoxIndex = i
      }
    }

    const largestBox = boxes[largestBoxIndex]
    const splitResult = splitBox(largestBox)

    if (!splitResult) break

    boxes.splice(largestBoxIndex, 1, splitResult[0], splitResult[1])
  }

  const palette = boxes.map(getAverageColor)

  if (hasTransparent) {
    palette.unshift({ r: 0, g: 0, b: 0, a: 0 })
    return { palette, transparentIndex: 0 }
  }

  return { palette, transparentIndex: null }
}

interface OctreeNode {
  children: (OctreeNode | null)[]
  colorCount: number
  r: number
  g: number
  b: number
  a: number
  level: number
  leaf: boolean
}

function createOctreeNode(level: number): OctreeNode {
  return {
    children: new Array(8).fill(null),
    colorCount: 0,
    r: 0,
    g: 0,
    b: 0,
    a: 0,
    level,
    leaf: false
  }
}

function getColorIndex(color: RGBA, level: number): number {
  let index = 0
  const mask = 0x80 >> level
  if (color.r & mask) index |= 0x4
  if (color.g & mask) index |= 0x2
  if (color.b & mask) index |= 0x1
  return index
}

function addColorToOctree(
  root: OctreeNode,
  color: RGBA,
  level: number,
  leaves: OctreeNode[]
): void {
  if (level >= 8) {
    root.r += color.r
    root.g += color.g
    root.b += color.b
    root.a += color.a
    root.colorCount++
    if (root.colorCount === 1) {
      root.leaf = true
      leaves.push(root)
    }
    return
  }

  const index = getColorIndex(color, level)
  if (!root.children[index]) {
    root.children[index] = createOctreeNode(level + 1)
  }

  addColorToOctree(root.children[index]!, color, level + 1, leaves)
}

function getLeafColor(node: OctreeNode): RGBA {
  return {
    r: Math.round(node.r / node.colorCount),
    g: Math.round(node.g / node.colorCount),
    b: Math.round(node.b / node.colorCount),
    a: Math.round(node.a / node.colorCount)
  }
}

export function octreeQuantize(
  pixels: RGBA[],
  colorCount: number
): { palette: RGBA[]; transparentIndex: number | null } {
  const opaquePixels = pixels.filter(p => p.a > 0)
  const hasTransparent = pixels.some(p => p.a === 0)

  if (opaquePixels.length === 0) {
    return {
      palette: hasTransparent ? [{ r: 0, g: 0, b: 0, a: 0 }] : [],
      transparentIndex: hasTransparent ? 0 : null
    }
  }

  const root = createOctreeNode(0)
  const leaves: OctreeNode[] = []

  for (const pixel of opaquePixels) {
    addColorToOctree(root, pixel, 0, leaves)
  }

  const targetColors = colorCount - (hasTransparent ? 1 : 0)

  while (leaves.length > targetColors) {
    let minCount = Infinity
    let minIndex = -1

    for (let i = 0; i < leaves.length; i++) {
      if (leaves[i].colorCount < minCount) {
        minCount = leaves[i].colorCount
        minIndex = i
      }
    }

    if (minIndex === -1) break

    const leafToRemove = leaves[minIndex]
    let parent: OctreeNode | null = root
    let currentLevel = 0

    while (currentLevel < leafToRemove.level - 1) {
      const index = getColorIndex(getLeafColor(leafToRemove), currentLevel)
      if (!parent.children[index]) break
      parent = parent.children[index]
      currentLevel++
    }

    leaves.splice(minIndex, 1)
  }

  const palette = leaves.slice(0, targetColors).map(getLeafColor)

  if (hasTransparent) {
    palette.unshift({ r: 0, g: 0, b: 0, a: 0 })
    return { palette, transparentIndex: 0 }
  }

  return { palette, transparentIndex: null }
}

export function findNearestColorIndex(
  color: RGBA,
  palette: RGBA[],
  ignoreTransparent: boolean = true
): number {
  if (color.a === 0 && palette.some(p => p.a === 0)) {
    return palette.findIndex(p => p.a === 0)
  }

  let minDistance = Infinity
  let nearestIndex = 0

  for (let i = 0; i < palette.length; i++) {
    const p = palette[i]
    if (ignoreTransparent && p.a === 0) continue

    const dr = color.r - p.r
    const dg = color.g - p.g
    const db = color.b - p.b
    const da = color.a - p.a
    const distance = dr * dr + dg * dg + db * db + da * da * 2

    if (distance < minDistance) {
      minDistance = distance
      nearestIndex = i
    }
  }

  return nearestIndex
}

export function floydSteinbergDither(
  imageData: ImageData,
  palette: RGBA[],
  transparentIndex: number | null
): Uint8ClampedArray {
  const width = imageData.width
  const height = imageData.height
  const pixels: RGBA[][] = []
  const result = new Uint8ClampedArray(width * height)

  for (let y = 0; y < height; y++) {
    pixels[y] = []
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      pixels[y][x] = {
        r: imageData.data[idx],
        g: imageData.data[idx + 1],
        b: imageData.data[idx + 2],
        a: imageData.data[idx + 3] / 255
      }
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const oldColor = pixels[y][x]

      if (oldColor.a < 0.5 && transparentIndex !== null) {
        result[y * width + x] = transparentIndex
        continue
      }

      const newIndex = findNearestColorIndex(oldColor, palette)
      result[y * width + x] = newIndex

      const newColor = palette[newIndex]
      const errR = oldColor.r - newColor.r
      const errG = oldColor.g - newColor.g
      const errB = oldColor.b - newColor.b

      if (x + 1 < width) {
        pixels[y][x + 1].r += (errR * 7) / 16
        pixels[y][x + 1].g += (errG * 7) / 16
        pixels[y][x + 1].b += (errB * 7) / 16
      }
      if (x - 1 >= 0 && y + 1 < height) {
        pixels[y + 1][x - 1].r += (errR * 3) / 16
        pixels[y + 1][x - 1].g += (errG * 3) / 16
        pixels[y + 1][x - 1].b += (errB * 3) / 16
      }
      if (y + 1 < height) {
        pixels[y + 1][x].r += (errR * 5) / 16
        pixels[y + 1][x].g += (errG * 5) / 16
        pixels[y + 1][x].b += (errB * 5) / 16
      }
      if (x + 1 < width && y + 1 < height) {
        pixels[y + 1][x + 1].r += (errR * 1) / 16
        pixels[y + 1][x + 1].g += (errG * 1) / 16
        pixels[y + 1][x + 1].b += (errB * 1) / 16
      }
    }
  }

  return result
}

export function imageDataToRGBAArray(imageData: ImageData): RGBA[] {
  const result: RGBA[] = []
  for (let i = 0; i < imageData.data.length; i += 4) {
    result.push({
      r: imageData.data[i],
      g: imageData.data[i + 1],
      b: imageData.data[i + 2],
      a: imageData.data[i + 3] / 255
    })
  }
  return result
}
