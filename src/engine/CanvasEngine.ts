import type { RGBA, Layer, Brush, SymmetryMode, OnionSkinConfig, Point } from '@/types'
import { setPixelInImageData, getPixelFromImageData, colorsEqual, createEmptyImageData, copyImageData } from '@/utils/color'
import { getSymmetryPoints, applyJitter } from '@/utils/symmetry'

interface CanvasLayers {
  background: HTMLCanvasElement
  grid: HTMLCanvasElement
  layers: Map<string, HTMLCanvasElement>
  onionSkin: HTMLCanvasElement
  preview: HTMLCanvasElement
}

interface CanvasOptions {
  width: number
  height: number
  zoom: number
  panX: number
  panY: number
  showGrid: boolean
}

export class CanvasEngine {
  private container: HTMLElement
  private width: number
  private height: number
  private zoom: number
  private panX: number
  private panY: number
  private showGrid: boolean

  private canvases: CanvasLayers
  private ctxs: {
    background: CanvasRenderingContext2D
    grid: CanvasRenderingContext2D
    onionSkin: CanvasRenderingContext2D
    preview: CanvasRenderingContext2D
  }

  private layerCache: Map<string, ImageData> = new Map()
  private dirtyRegions: Array<{ x: number; y: number; width: number; height: number }> = []
  private animationFrameId: number | null = null
  private isRendering: boolean = false

  private activeLayerId: string = ''
  private layers: Layer[] = []

  constructor(container: HTMLElement, options: CanvasOptions) {
    this.container = container
    this.width = options.width
    this.height = options.height
    this.zoom = options.zoom
    this.panX = options.panX
    this.panY = options.panY
    this.showGrid = options.showGrid

    this.canvases = this.createCanvases()
    this.ctxs = {
      background: this.canvases.background.getContext('2d')!,
      grid: this.canvases.grid.getContext('2d')!,
      onionSkin: this.canvases.onionSkin.getContext('2d')!,
      preview: this.canvases.preview.getContext('2d')!
    }

    this.renderBackground()
    this.renderGrid()
    this.setupEventListeners()
  }

  private createCanvases(): CanvasLayers {
    const containerRect = this.container.getBoundingClientRect()

    const createCanvas = (zIndex: number, className: string): HTMLCanvasElement => {
      const canvas = document.createElement('canvas')
      canvas.width = containerRect.width
      canvas.height = containerRect.height
      canvas.style.position = 'absolute'
      canvas.style.top = '0'
      canvas.style.left = '0'
      canvas.style.imageRendering = 'pixelated'
      canvas.style.zIndex = zIndex.toString()
      canvas.className = className
      this.container.appendChild(canvas)
      return canvas
    }

    return {
      background: createCanvas(1, 'canvas-background'),
      grid: createCanvas(2, 'canvas-grid'),
      layers: new Map(),
      onionSkin: createCanvas(3, 'canvas-onion-skin'),
      preview: createCanvas(4, 'canvas-preview')
    }
  }

  private setupEventListeners(): void {
    const observer = new ResizeObserver(() => {
      this.resize()
    })
    observer.observe(this.container)
  }

  resize(): void {
    const rect = this.container.getBoundingClientRect()
    const canvases = [
      this.canvases.background,
      this.canvases.grid,
      this.canvases.onionSkin,
      this.canvases.preview,
      ...this.canvases.layers.values()
    ]
    canvases.forEach((c) => {
      c.width = rect.width
      c.height = rect.height
    })
    this.renderBackground()
    this.renderGrid()
    this.scheduleRender()
  }

  setZoom(zoom: number): void {
    this.zoom = Math.max(1, Math.min(64, zoom))
    this.renderGrid()
    this.scheduleRender()
  }

  setPan(x: number, y: number): void {
    this.panX = x
    this.panY = y
    this.scheduleRender()
  }

  setShowGrid(show: boolean): void {
    this.showGrid = show
    this.renderGrid()
    this.scheduleRender()
  }

  setSize(width: number, height: number): void {
    this.width = width
    this.height = height
    this.layerCache.clear()
    this.canvases.layers.forEach((c) => c.remove())
    this.canvases.layers.clear()
    this.renderBackground()
    this.renderGrid()
    this.scheduleRender()
  }

  getZoom(): number {
    return this.zoom
  }

  getPan(): { x: number; y: number } {
    return { x: this.panX, y: this.panY }
  }

  getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height }
  }

  screenToPixel(screenX: number, screenY: number): Point {
    const rect = this.canvases.background.getBoundingClientRect()
    const x = Math.floor((screenX - rect.left - this.panX) / this.zoom)
    const y = Math.floor((screenY - rect.top - this.panY) / this.zoom)
    return { x, y }
  }

  pixelToScreen(pixelX: number, pixelY: number): Point {
    const rect = this.canvases.background.getBoundingClientRect()
    return {
      x: pixelX * this.zoom + this.panX + rect.left,
      y: pixelY * this.zoom + this.panY + rect.top
    }
  }

  private getLayerCanvas(layerId: string): HTMLCanvasElement {
    if (!this.canvases.layers.has(layerId)) {
      const canvas = document.createElement('canvas')
      const rect = this.container.getBoundingClientRect()
      canvas.width = rect.width
      canvas.height = rect.height
      canvas.style.position = 'absolute'
      canvas.style.top = '0'
      canvas.style.left = '0'
      canvas.style.imageRendering = 'pixelated'
      canvas.style.zIndex = '2'
      this.container.appendChild(canvas)
      this.canvases.layers.set(layerId, canvas)
    }
    return this.canvases.layers.get(layerId)!
  }

  private getLayerContext(layerId: string): CanvasRenderingContext2D {
    return this.getLayerCanvas(layerId).getContext('2d')!
  }

  renderBackground(): void {
    const ctx = this.ctxs.background
    const canvas = this.canvases.background
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const checkerSize = this.zoom
    const startX = this.panX % (checkerSize * 2)
    const startY = this.panY % (checkerSize * 2)

    for (let y = startY; y < canvas.height; y += checkerSize) {
      for (let x = startX; x < canvas.width; x += checkerSize * 2) {
        const row = Math.floor((y - startY) / checkerSize) % 2 === 0
        ctx.fillStyle = row ? '#2a2d34' : '#1a1d24'
        ctx.fillRect(x, y, checkerSize, checkerSize)
        ctx.fillStyle = row ? '#1a1d24' : '#2a2d34'
        ctx.fillRect(x + checkerSize, y, checkerSize, checkerSize)
      }
    }
  }

  renderGrid(): void {
    const ctx = this.ctxs.grid
    const canvas = this.canvases.grid
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!this.showGrid || this.zoom < 4) return

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
    ctx.lineWidth = 1

    for (let x = 0; x <= this.width; x++) {
      const screenX = x * this.zoom + this.panX
      ctx.beginPath()
      ctx.moveTo(screenX, 0)
      ctx.lineTo(screenX, canvas.height)
      ctx.stroke()
    }

    for (let y = 0; y <= this.height; y++) {
      const screenY = y * this.zoom + this.panY
      ctx.beginPath()
      ctx.moveTo(0, screenY)
      ctx.lineTo(canvas.width, screenY)
      ctx.stroke()
    }

    if (this.zoom >= 8) {
      ctx.strokeStyle = 'rgba(108, 92, 231, 0.3)'
      ctx.lineWidth = 2

      const midX = Math.floor(this.width / 2) * this.zoom + this.panX
      const midY = Math.floor(this.height / 2) * this.zoom + this.panY

      ctx.beginPath()
      ctx.moveTo(midX, 0)
      ctx.lineTo(midX, canvas.height)
      ctx.moveTo(0, midY)
      ctx.lineTo(canvas.width, midY)
      ctx.stroke()
    }
  }

  renderLayer(layer: Layer): void {
    if (!layer.pixels) return

    const canvas = this.getLayerCanvas(layer.id)
    const ctx = canvas.getContext('2d')!
    const rect = this.container.getBoundingClientRect()

    ctx.clearRect(0, 0, rect.width, rect.height)

    if (!layer.visible) return

    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = this.width
    tempCanvas.height = this.height
    const tempCtx = tempCanvas.getContext('2d')!
    tempCtx.putImageData(layer.pixels, 0, 0)

    ctx.globalAlpha = layer.opacity
    ctx.globalCompositeOperation = layer.blendMode
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tempCanvas, this.panX, this.panY, this.width * this.zoom, this.height * this.zoom)

    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  renderOnionSkin(
    frames: Array<{ layers: Layer[] }>,
    currentIndex: number,
    config: OnionSkinConfig
  ): void {
    const ctx = this.ctxs.onionSkin
    const canvas = this.canvases.onionSkin
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!config.enabled) return

    for (let i = 1; i <= config.prevFrames; i++) {
      const frameIndex = currentIndex - i
      if (frameIndex < 0) break

      const frame = frames[frameIndex]
      if (!frame) continue

      const alpha = config.opacity * (1 - (i - 1) / config.prevFrames)
      this.renderFrameLayers(frame.layers, ctx, alpha, config.colorTint ? 'cyan' : null)
    }

    for (let i = 1; i <= config.nextFrames; i++) {
      const frameIndex = currentIndex + i
      if (frameIndex >= frames.length) break

      const frame = frames[frameIndex]
      if (!frame) continue

      const alpha = config.opacity * (1 - (i - 1) / config.nextFrames)
      this.renderFrameLayers(frame.layers, ctx, alpha, config.colorTint ? 'red' : null)
    }
  }

  private renderFrameLayers(
    layers: Layer[],
    ctx: CanvasRenderingContext2D,
    alpha: number,
    colorTint: string | null
  ): void {
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = this.width
    tempCanvas.height = this.height
    const tempCtx = tempCanvas.getContext('2d')!

    for (const layer of layers) {
      if (!layer.visible || !layer.pixels) continue
      tempCtx.globalAlpha = layer.opacity
      tempCtx.globalCompositeOperation = layer.blendMode
      tempCtx.putImageData(layer.pixels, 0, 0)
    }

    ctx.globalAlpha = alpha
    ctx.imageSmoothingEnabled = false

    if (colorTint) {
      const tintCanvas = document.createElement('canvas')
      tintCanvas.width = this.width
      tintCanvas.height = this.height
      const tintCtx = tintCanvas.getContext('2d')!
      tintCtx.drawImage(tempCanvas, 0, 0)
      tintCtx.globalCompositeOperation = 'source-atop'
      tintCtx.fillStyle = colorTint === 'cyan' ? 'rgba(0, 255, 255, 0.5)' : 'rgba(255, 0, 0, 0.5)'
      tintCtx.fillRect(0, 0, this.width, this.height)
      ctx.drawImage(tintCanvas, this.panX, this.panY, this.width * this.zoom, this.height * this.zoom)
    } else {
      ctx.drawImage(tempCanvas, this.panX, this.panY, this.width * this.zoom, this.height * this.zoom)
    }

    ctx.globalAlpha = 1
  }

  clearPreview(): void {
    const ctx = this.ctxs.preview
    const canvas = this.canvases.preview
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  private getSymmetryLines(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    mode: SymmetryMode,
    centerX: number,
    centerY: number
  ): Array<{ x1: number; y1: number; x2: number; y2: number }> {
    if (mode === 'none') {
      return [{ x1: x0, y1: y0, x2: x1, y2: y1 }]
    }

    const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
    const dx0 = x0 - centerX
    const dy0 = y0 - centerY
    const dx1 = x1 - centerX
    const dy1 = y1 - centerY

    lines.push({ x1: x0, y1: y0, x2: x1, y2: y1 })

    if (mode === 'horizontal' || mode === 'quadrant') {
      const mx0 = centerX - dx0
      const mx1 = centerX - dx1
      lines.push({ x1: mx0, y1: y0, x2: mx1, y2: y1 })
    }

    if (mode === 'vertical' || mode === 'quadrant') {
      const my0 = centerY - dy0
      const my1 = centerY - dy1
      lines.push({ x1: x0, y1: my0, x2: x1, y2: my1 })
    }

    if (mode === 'quadrant') {
      const mx0 = centerX - dx0
      const my0 = centerY - dy0
      const mx1 = centerX - dx1
      const my1 = centerY - dy1
      lines.push({ x1: mx0, y1: my0, x2: mx1, y2: my1 })
    }

    return lines
  }

  private bresenhamLine(x0: number, y0: number, x1: number, y1: number): Point[] {
    const points: Point[] = []
    const dx = Math.abs(x1 - x0)
    const dy = Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx - dy

    while (true) {
      points.push({ x: x0, y: y0 })

      if (x0 === x1 && y0 === y1) break

      const e2 = 2 * err
      if (e2 > -dy) {
        err -= dy
        x0 += sx
      }
      if (e2 < dx) {
        err += dx
        y0 += sy
      }
    }

    return points
  }

  floodFill(
    imageData: ImageData,
    x: number,
    y: number,
    fillColor: RGBA,
    tolerance: number = 0
  ): { pixels: Array<{ x: number; y: number }>; minX: number; minY: number; maxX: number; maxY: number } {
    const targetColor = getPixelFromImageData(imageData, x, y)
    if (colorsEqual(targetColor, fillColor, tolerance)) {
      return { pixels: [], minX: x, minY: y, maxX: x, maxY: y }
    }

    const filled = new Set<string>()
    const pixels: Array<{ x: number; y: number }> = []
    const stack: Array<{ x: number; y: number }> = [{ x, y }]

    let minX = x,
      maxX = x,
      minY = y,
      maxY = y

    while (stack.length > 0) {
      const point = stack.pop()!
      const key = `${point.x},${point.y}`

      if (filled.has(key)) continue
      if (
        point.x < 0 ||
        point.x >= this.width ||
        point.y < 0 ||
        point.y >= this.height
      ) {
        continue
      }

      const currentColor = getPixelFromImageData(imageData, point.x, point.y)
      if (!colorsEqual(currentColor, targetColor, tolerance)) continue

      filled.add(key)
      pixels.push(point)
      minX = Math.min(minX, point.x)
      maxX = Math.max(maxX, point.x)
      minY = Math.min(minY, point.y)
      maxY = Math.max(maxY, point.y)

      setPixelInImageData(imageData, point.x, point.y, fillColor)

      stack.push({ x: point.x + 1, y: point.y })
      stack.push({ x: point.x - 1, y: point.y })
      stack.push({ x: point.x, y: point.y + 1 })
      stack.push({ x: point.x, y: point.y - 1 })
    }

    return { pixels, minX, minY, maxX, maxY }
  }

  getPixelAt(layerPixels: ImageData, x: number, y: number): RGBA | null {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null
    return getPixelFromImageData(layerPixels, x, y)
  }

  scheduleRender(): void {
    if (this.animationFrameId !== null) return

    this.animationFrameId = requestAnimationFrame(() => {
      this.animationFrameId = null
      this.render()
    })
  }

  render(): void {
    if (this.isRendering) return
    this.isRendering = true

    requestAnimationFrame(() => {
      this.isRendering = false
    })
  }

  renderAll(layers: Layer[], onionSkinFrames: Array<{ layers: Layer[] }>, currentFrameIndex: number, onionSkinConfig: OnionSkinConfig): void {
    for (const layer of layers) {
      this.renderLayer(layer)
    }
    this.renderOnionSkin(onionSkinFrames, currentFrameIndex, onionSkinConfig)
  }

  destroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId)
    }
    this.canvases.background.remove()
    this.canvases.grid.remove()
    this.canvases.onionSkin.remove()
    this.canvases.preview.remove()
    this.canvases.layers.forEach((c) => c.remove())
    this.layerCache.clear()
  }

  getPreviewCanvas(): HTMLCanvasElement {
    return this.canvases.preview
  }

  setLayers(layers: Layer[]): void {
    this.layers = layers
  }

  getLayers(): Layer[] {
    return this.layers
  }

  setActiveLayerId(layerId: string): void {
    this.activeLayerId = layerId
  }

  getActiveLayerId(): string {
    return this.activeLayerId
  }

  getActiveLayer(): Layer | undefined {
    return this.layers.find(l => l.id === this.activeLayerId)
  }

  updateLayer(layer: Layer): void {
    const index = this.layers.findIndex(l => l.id === layer.id)
    if (index !== -1) {
      this.layers[index] = layer
    }
  }

  drawPixel(
    x: number,
    y: number,
    color: RGBA,
    brush: Brush,
    symmetryMode: SymmetryMode,
    symmetryCenterX: number,
    symmetryCenterY: number,
    isEraser: boolean = false
  ): Array<{ x: number; y: number }> {
    const activeLayer = this.getActiveLayer()
    if (!activeLayer || !activeLayer.pixels || activeLayer.locked) return []

    return this._drawPixel(
      activeLayer.pixels,
      x, y, color, brush,
      symmetryMode, symmetryCenterX, symmetryCenterY,
      isEraser
    )
  }

  private _drawPixel(
    imageData: ImageData,
    x: number,
    y: number,
    color: RGBA,
    brush: Brush,
    symmetryMode: SymmetryMode,
    symmetryCenterX: number,
    symmetryCenterY: number,
    isEraser: boolean = false
  ): Array<{ x: number; y: number }> {
    const drawnPixels: Array<{ x: number; y: number }> = []
    const size = brush.size
    const halfSize = Math.floor(size / 2)

    const points = getSymmetryPoints(x, y, symmetryCenterX, symmetryCenterY, symmetryMode)

    for (const point of points) {
      const jittered = applyJitter(point.x, point.y, brush.jitter, size)

      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          const px = jittered.x + dx - halfSize
          const py = jittered.y + dy - halfSize

          if (px < 0 || px >= this.width || py < 0 || py >= this.height) {
            continue
          }

          if (brush.shape === 'circle' && size > 1) {
            const centerX = halfSize + 0.5
            const centerY = halfSize + 0.5
            const distance = Math.sqrt((dx + 0.5 - centerX) ** 2 + (dy + 0.5 - centerY) ** 2)
            if (distance > halfSize + 0.5) continue
          }

          if (brush.pattern) {
            const patternX = dx % brush.pattern[0].length
            const patternY = dy % brush.pattern.length
            if (brush.pattern[patternY][patternX] === 0) continue
          }

          if (isEraser) {
            setPixelInImageData(imageData, px, py, { r: 0, g: 0, b: 0, a: 0 })
          } else {
            setPixelInImageData(imageData, px, py, color)
          }

          drawnPixels.push({ x: px, y: py })
        }
      }
    }

    return drawnPixels
  }

  drawLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: RGBA,
    brush: Brush,
    symmetryMode: SymmetryMode,
    symmetryCenterX: number,
    symmetryCenterY: number,
    isEraser: boolean = false
  ): Array<{ x: number; y: number }> {
    const activeLayer = this.getActiveLayer()
    if (!activeLayer || !activeLayer.pixels || activeLayer.locked) return []

    return this._drawLine(
      activeLayer.pixels,
      x0, y0, x1, y1, color, brush,
      symmetryMode, symmetryCenterX, symmetryCenterY,
      isEraser
    )
  }

  private _drawLine(
    imageData: ImageData,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: RGBA,
    brush: Brush,
    symmetryMode: SymmetryMode,
    symmetryCenterX: number,
    symmetryCenterY: number,
    isEraser: boolean = false
  ): Array<{ x: number; y: number }> {
    const drawnPixels: Array<{ x: number; y: number }> = []
    const lines = this.getSymmetryLines(x0, y0, x1, y1, symmetryMode, symmetryCenterX, symmetryCenterY)

    for (const line of lines) {
      const pixels = this.bresenhamLine(line.x1, line.y1, line.x2, line.y2)
      for (const point of pixels) {
        const px = this._drawPixel(imageData, point.x, point.y, color, brush, 'none', 0, 0, isEraser)
        drawnPixels.push(...px)
      }
    }

    return drawnPixels
  }

  renderPreview(
    pixels: Array<{ x: number; y: number; color: RGBA }> | null,
    brush: Brush,
    symmetryMode: SymmetryMode,
    symmetryCenterX: number,
    symmetryCenterY: number,
    cursorX?: number,
    cursorY?: number
  ): void {
    const ctx = this.ctxs.preview
    const canvas = this.canvases.preview
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const previewPixels = pixels || (cursorX !== undefined && cursorY !== undefined
      ? [{ x: cursorX, y: cursorY, color: { r: 255, g: 255, b: 255, a: 0.5 } }]
      : [])

    const size = brush.size
    for (const pixel of previewPixels) {
      const points = getSymmetryPoints(
        pixel.x,
        pixel.y,
        symmetryCenterX,
        symmetryCenterY,
        symmetryMode
      )

      for (const point of points) {
        const jittered = applyJitter(point.x, point.y, brush.jitter, size)

        if (
          jittered.x < 0 ||
          jittered.x >= this.width ||
          jittered.y < 0 ||
          jittered.y >= this.height
        ) {
          continue
        }

        const screenX = jittered.x * this.zoom + this.panX
        const screenY = jittered.y * this.zoom + this.panY

        ctx.fillStyle = `rgba(${pixel.color.r}, ${pixel.color.g}, ${pixel.color.b}, ${pixel.color.a})`

        if (brush.shape === 'circle' && size > 1) {
          const radius = (size * this.zoom) / 2
          ctx.beginPath()
          ctx.arc(screenX + radius, screenY + radius, radius, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(screenX, screenY, size * this.zoom, size * this.zoom)
        }
      }
    }
  }

  floodFillAt(
    x: number,
    y: number,
    fillColor: RGBA,
    tolerance: number = 0
  ): { pixels: Array<{ x: number; y: number }>; minX: number; minY: number; maxX: number; maxY: number } | null {
    const activeLayer = this.getActiveLayer()
    if (!activeLayer || !activeLayer.pixels || activeLayer.locked) return null

    return this.floodFill(activeLayer.pixels, x, y, fillColor, tolerance)
  }

  getActiveLayerPixels(): ImageData | null {
    const activeLayer = this.getActiveLayer()
    return activeLayer?.pixels || null
  }
}
