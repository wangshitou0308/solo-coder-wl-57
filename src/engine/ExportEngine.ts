import type { Frame, Layer, RGBA, ExportConfig } from '@/types'
import {
  medianCutQuantize,
  octreeQuantize,
  floydSteinbergDither,
  findNearestColorIndex,
  imageDataToRGBAArray
} from '@/utils/quantize'
import { rgbaToHex } from '@/utils/color'
import GIF from 'gif.js'
import UPNG from 'upng-js'

export class ExportEngine {
  private width: number
  private height: number

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
  }

  async export(
    frames: Frame[],
    config: ExportConfig,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const startFrame = config.frameRange ? config.frameRange[0] : 0
    const endFrame = config.frameRange ? config.frameRange[1] : frames.length - 1
    const exportFrames = frames.slice(startFrame, endFrame + 1)

    switch (config.format) {
      case 'png':
        return this.exportPNG(exportFrames, config)
      case 'gif':
        return this.exportGIF(exportFrames, config, onProgress)
      case 'apng':
        return this.exportAPNG(exportFrames, config)
      case 'spritesheet':
        return this.exportSpriteSheet(exportFrames, config)
      default:
        throw new Error(`Unsupported export format: ${config.format}`)
    }
  }

  private composeFrameToCanvas(layers: Layer[], scale: number = 1, transparent: boolean = true): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = this.width * scale
    canvas.height = this.height * scale
    const ctx = canvas.getContext('2d')!

    if (!transparent) {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }

    ctx.imageSmoothingEnabled = false

    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = this.width
    tempCanvas.height = this.height
    const tempCtx = tempCanvas.getContext('2d')!
    tempCtx.imageSmoothingEnabled = false

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i]
      if (!layer.visible || !layer.pixels) continue

      tempCtx.clearRect(0, 0, this.width, this.height)
      tempCtx.globalAlpha = layer.opacity
      tempCtx.globalCompositeOperation = layer.blendMode
      tempCtx.putImageData(layer.pixels, 0, 0)

      ctx.drawImage(tempCanvas, 0, 0, this.width * scale, this.height * scale)
    }

    return canvas
  }

  private composeFrameToImageData(layers: Layer[], transparent: boolean = true): ImageData {
    const canvas = document.createElement('canvas')
    canvas.width = this.width
    canvas.height = this.height
    const ctx = canvas.getContext('2d')!

    if (!transparent) {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, this.width, this.height)
    }

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i]
      if (!layer.visible || !layer.pixels) continue

      ctx.globalAlpha = layer.opacity
      ctx.globalCompositeOperation = layer.blendMode
      ctx.putImageData(layer.pixels, 0, 0)
    }

    return ctx.getImageData(0, 0, this.width, this.height)
  }

  private async exportPNG(frames: Frame[], config: ExportConfig): Promise<Blob> {
    const canvas = this.composeFrameToCanvas(frames[0].layers, config.scale, config.transparent)

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to export PNG'))
      }, 'image/png')
    })
  }

  private async exportGIF(
    frames: Frame[],
    config: ExportConfig,
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const colorCount = Math.min(config.colors || 256, 256)
    const fps = config.fps || 12
    const delay = Math.round(1000 / fps)

    const allPixels: RGBA[] = []
    const frameImageDatas: ImageData[] = []

    for (const frame of frames) {
      const imageData = this.composeFrameToImageData(frame.layers, config.transparent)
      frameImageDatas.push(imageData)
      allPixels.push(...imageDataToRGBAArray(imageData))
    }

    const quantizeFn = config.paletteAlgorithm === 'octree' ? octreeQuantize : medianCutQuantize
    const { palette, transparentIndex } = quantizeFn(allPixels, colorCount)

    const gif = new GIF({
      workers: 2,
      quality: 10,
      width: this.width * config.scale,
      height: this.height * config.scale,
      workerScript: '/gif.worker.js',
      transparent: transparentIndex !== null ? `0x${rgbaToHex(palette[transparentIndex].r, palette[transparentIndex].g, palette[transparentIndex].b).slice(1)}` : undefined
    })

    for (let i = 0; i < frameImageDatas.length; i++) {
      const imageData = frameImageDatas[i]

      if (config.scale > 1) {
        const scaledCanvas = document.createElement('canvas')
        scaledCanvas.width = this.width * config.scale
        scaledCanvas.height = this.height * config.scale
        const scaledCtx = scaledCanvas.getContext('2d')!
        scaledCtx.imageSmoothingEnabled = false

        const tempCanvas = document.createElement('canvas')
        tempCanvas.width = this.width
        tempCanvas.height = this.height
        tempCanvas.getContext('2d')!.putImageData(imageData, 0, 0)

        scaledCtx.drawImage(tempCanvas, 0, 0, this.width * config.scale, this.height * config.scale)
        gif.addFrame(scaledCanvas, { delay, copy: true })
      } else {
        const tempCanvas = document.createElement('canvas')
        tempCanvas.width = this.width
        tempCanvas.height = this.height
        tempCanvas.getContext('2d')!.putImageData(imageData, 0, 0)
        gif.addFrame(tempCanvas, { delay, copy: true })
      }

      onProgress?.((i + 1) / (frames.length + 1) * 0.8)
    }

    return new Promise((resolve, reject) => {
      gif.on('progress', (p: number) => {
        onProgress?.(0.8 + p * 0.2)
      })

      gif.on('finished', (blob: Blob) => {
        resolve(blob)
      })

      ;(gif as any).on('error', (error: Error) => {
        reject(error)
      })

      gif.render()
    })
  }

  private async exportAPNG(frames: Frame[], config: ExportConfig): Promise<Blob> {
    const fps = config.fps || 12
    const delay = Math.round(1000 / fps)

    const frameData: ArrayBuffer[] = []
    const delays: number[] = []

    for (const frame of frames) {
      const canvas = this.composeFrameToCanvas(frame.layers, config.scale, config.transparent)
      const ctx = canvas.getContext('2d')!
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      frameData.push(imageData.data.buffer)
      delays.push(delay)
    }

    const apngBuffer = UPNG.encode(
      frameData,
      this.width * config.scale,
      this.height * config.scale,
      0,
      delays
    )

    return new Blob([apngBuffer], { type: 'image/apng' })
  }

  private async exportSpriteSheet(frames: Frame[], config: ExportConfig): Promise<Blob> {
    const cols = config.cols || Math.ceil(Math.sqrt(frames.length))
    const rows = config.rows || Math.ceil(frames.length / cols)
    const spacing = config.spacing || 0
    const cellWidth = this.width * config.scale + spacing
    const cellHeight = this.height * config.scale + spacing

    const sheetWidth = cols * cellWidth - spacing
    const sheetHeight = rows * cellHeight - spacing

    const canvas = document.createElement('canvas')
    canvas.width = sheetWidth
    canvas.height = sheetHeight
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false

    if (!config.transparent) {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, sheetWidth, sheetHeight)
    }

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i]
      const row = Math.floor(i / cols)
      const col = i % cols
      const x = col * cellWidth
      const y = row * cellHeight

      const frameCanvas = this.composeFrameToCanvas(frame.layers, config.scale, config.transparent)
      ctx.drawImage(frameCanvas, x, y)
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Failed to export Sprite Sheet'))
      }, 'image/png')
    })
  }

  exportFrameAsImageData(frame: Frame, transparent: boolean = true): ImageData {
    return this.composeFrameToImageData(frame.layers, transparent)
  }

  generatePaletteFromFrames(
    frames: Frame[],
    colorCount: number = 256,
    algorithm: 'mediancut' | 'octree' = 'mediancut'
  ): { palette: RGBA[]; transparentIndex: number | null } {
    const allPixels: RGBA[] = []

    for (const frame of frames) {
      for (const layer of frame.layers) {
        if (layer.visible && layer.pixels) {
          allPixels.push(...imageDataToRGBAArray(layer.pixels))
        }
      }
    }

    const quantizeFn = algorithm === 'octree' ? octreeQuantize : medianCutQuantize
    return quantizeFn(allPixels, colorCount)
  }

  async downloadFile(blob: Blob, filename: string): Promise<void> {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }
}

export async function exportPNGSequence(
  frames: Frame[],
  width: number,
  height: number,
  scale: number = 1,
  transparent: boolean = true,
  filenamePrefix: string = 'frame',
  onProgress?: (progress: number) => void
): Promise<void> {
  const engine = new ExportEngine(width, height)

  for (let i = 0; i < frames.length; i++) {
    const config: ExportConfig = {
      format: 'png',
      scale,
      transparent
    }
    const blob = await engine.export([frames[i]], config)
    const paddedIndex = String(i).padStart(4, '0')
    await engine.downloadFile(blob, `${filenamePrefix}_${paddedIndex}.png`)
    onProgress?.((i + 1) / frames.length)
  }
}

export {
  medianCutQuantize,
  octreeQuantize,
  floydSteinbergDither,
  findNearestColorIndex
}
