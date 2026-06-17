import type { SymmetryMode, Point } from '@/types'

export function getSymmetryPoints(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  mode: SymmetryMode
): Point[] {
  const points: Point[] = [{ x, y }]

  if (mode === 'none') {
    return points
  }

  const dx = x - centerX
  const dy = y - centerY

  if (mode === 'horizontal' || mode === 'quadrant') {
    const mirrorX = centerX - dx
    if (mirrorX !== x) {
      points.push({ x: mirrorX, y })
    }
  }

  if (mode === 'vertical' || mode === 'quadrant') {
    const mirrorY = centerY - dy
    if (mirrorY !== y) {
      points.push({ x, y: mirrorY })
    }
  }

  if (mode === 'quadrant') {
    const mirrorX = centerX - dx
    const mirrorY = centerY - dy
    if (mirrorX !== x || mirrorY !== y) {
      points.push({ x: mirrorX, y: mirrorY })
    }
  }

  return points
}

export function getSymmetryLinePoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  centerX: number,
  centerY: number,
  mode: SymmetryMode
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [
    { x1, y1, x2, y2 }
  ]

  if (mode === 'none') {
    return lines
  }

  const dx1 = x1 - centerX
  const dy1 = y1 - centerY
  const dx2 = x2 - centerX
  const dy2 = y2 - centerY

  if (mode === 'horizontal' || mode === 'quadrant') {
    const mx1 = centerX - dx1
    const mx2 = centerX - dx2
    if (mx1 !== x1 || mx2 !== x2) {
      lines.push({ x1: mx1, y1, x2: mx2, y2 })
    }
  }

  if (mode === 'vertical' || mode === 'quadrant') {
    const my1 = centerY - dy1
    const my2 = centerY - dy2
    if (my1 !== y1 || my2 !== y2) {
      lines.push({ x1, y1: my1, x2, y2: my2 })
    }
  }

  if (mode === 'quadrant') {
    const mx1 = centerX - dx1
    const my1 = centerY - dy1
    const mx2 = centerX - dx2
    const my2 = centerY - dy2
    if (mx1 !== x1 || my1 !== y1 || mx2 !== x2 || my2 !== y2) {
      lines.push({ x1: mx1, y1: my1, x2: mx2, y2: my2 })
    }
  }

  return lines
}

export function applyJitter(x: number, y: number, jitter: number, brushSize: number): Point {
  if (jitter <= 0) return { x, y }

  const range = jitter * brushSize
  const offsetX = (Math.random() - 0.5) * 2 * range
  const offsetY = (Math.random() - 0.5) * 2 * range

  return {
    x: Math.round(x + offsetX),
    y: Math.round(y + offsetY)
  }
}
