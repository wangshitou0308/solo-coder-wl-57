import type { Frame, Layer, OnionSkinConfig } from '@/types'
import { useAnimationStore } from '@/store/useAnimationStore'
import { useProjectStore } from '@/store/useProjectStore'

export class AnimationEngine {
  private playbackTimer: number | null = null
  private frameAccumulator: number = 0
  private lastTimestamp: number = 0
  private isPlaying: boolean = false

  constructor() {}

  startPlayback(): void {
    if (this.isPlaying) return

    this.isPlaying = true
    this.lastTimestamp = performance.now()
    this.frameAccumulator = 0
    useAnimationStore.setState({ isPlaying: true, playbackDirection: 1 })
    this.animationLoop()
  }

  stopPlayback(): void {
    this.isPlaying = false
    useAnimationStore.setState({ isPlaying: false })
    if (this.playbackTimer !== null) {
      cancelAnimationFrame(this.playbackTimer)
      this.playbackTimer = null
    }
  }

  togglePlayback(): void {
    if (this.isPlaying) {
      this.stopPlayback()
    } else {
      this.startPlayback()
    }
  }

  private animationLoop = (): void => {
    if (!this.isPlaying) return

    const now = performance.now()
    const delta = now - this.lastTimestamp
    this.lastTimestamp = now

    const state = useAnimationStore.getState()
    const project = useProjectStore.getState().currentProject

    if (!project || project.frames.length === 0) {
      this.stopPlayback()
      return
    }

    const frame = project.frames[state.currentFrameIndex]
    const frameDuration = frame.duration > 0 ? frame.duration : 1000 / state.fps

    this.frameAccumulator += delta

    while (this.frameAccumulator >= frameDuration && this.isPlaying) {
      this.frameAccumulator -= frameDuration
      this.advanceFrame()
    }

    this.playbackTimer = requestAnimationFrame(this.animationLoop)
  }

  private advanceFrame(): void {
    const state = useAnimationStore.getState()
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const { currentFrameIndex, playbackDirection, playMode } = state
    const maxIndex = project.frames.length - 1

    let newIndex = currentFrameIndex + playbackDirection

    if (newIndex < 0) {
      if (playMode === 'loop') {
        newIndex = maxIndex
      } else if (playMode === 'pingpong') {
        newIndex = 0
        useAnimationStore.setState({ playbackDirection: 1 })
      } else {
        this.stopPlayback()
        return
      }
    } else if (newIndex > maxIndex) {
      if (playMode === 'loop') {
        newIndex = 0
      } else if (playMode === 'pingpong') {
        newIndex = maxIndex
        useAnimationStore.setState({ playbackDirection: -1 })
      } else {
        this.stopPlayback()
        return
      }
    }

    useAnimationStore.setState({ currentFrameIndex: newIndex })
  }

  stepForward(): void {
    const state = useAnimationStore.getState()
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const newIndex = Math.min(state.currentFrameIndex + 1, project.frames.length - 1)
    useAnimationStore.setState({ currentFrameIndex: newIndex })
  }

  stepBackward(): void {
    const state = useAnimationStore.getState()
    const newIndex = Math.max(state.currentFrameIndex - 1, 0)
    useAnimationStore.setState({ currentFrameIndex: newIndex })
  }

  gotoFirstFrame(): void {
    useAnimationStore.setState({ currentFrameIndex: 0 })
  }

  gotoLastFrame(): void {
    const project = useProjectStore.getState().currentProject
    if (!project) return
    useAnimationStore.setState({ currentFrameIndex: project.frames.length - 1 })
  }

  gotoFrame(index: number): void {
    const project = useProjectStore.getState().currentProject
    if (!project) return
    const clamped = Math.max(0, Math.min(index, project.frames.length - 1))
    useAnimationStore.setState({ currentFrameIndex: clamped })
  }

  setFps(fps: number): void {
    useAnimationStore.setState({ fps: Math.max(1, Math.min(60, fps)) })
  }

  setPlayMode(mode: 'loop' | 'pingpong' | 'once'): void {
    useAnimationStore.setState({ playMode: mode })
  }

  setOnionSkin(config: Partial<OnionSkinConfig>): void {
    useAnimationStore.setState((state) => ({
      onionSkin: { ...state.onionSkin, ...config }
    }))
  }

  getTotalDuration(): number {
    const project = useProjectStore.getState().currentProject
    if (!project) return 0
    return project.frames.reduce((sum, frame) => sum + frame.duration, 0)
  }

  getCurrentTime(): number {
    const state = useAnimationStore.getState()
    const project = useProjectStore.getState().currentProject
    if (!project) return 0

    let time = 0
    for (let i = 0; i < state.currentFrameIndex; i++) {
      time += project.frames[i].duration
    }
    time += (state.currentFrameIndex / state.fps) * 1000 * (this.frameAccumulator / 1000)
    return time
  }

  destroy(): void {
    this.stopPlayback()
  }
}

export function importImageAsFrame(
  image: HTMLImageElement,
  frameWidth: number,
  frameHeight: number
): Frame[] {
  const frames: Frame[] = []
  const cols = Math.floor(image.width / frameWidth)
  const rows = Math.floor(image.height / frameHeight)

  const offscreenCanvas = document.createElement('canvas')
  offscreenCanvas.width = frameWidth
  offscreenCanvas.height = frameHeight
  const ctx = offscreenCanvas.getContext('2d')!

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.clearRect(0, 0, frameWidth, frameHeight)
      ctx.drawImage(
        image,
        col * frameWidth,
        row * frameHeight,
        frameWidth,
        frameHeight,
        0,
        0,
        frameWidth,
        frameHeight
      )

      const imageData = ctx.getImageData(0, 0, frameWidth, frameHeight)
      const frame: Frame = {
        id: Math.random().toString(36).substr(2, 9),
        duration: 100,
        layers: [
          {
            id: Math.random().toString(36).substr(2, 9),
            name: 'Layer 1',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            pixels: imageData
          }
        ]
      }
      frames.push(frame)
    }
  }

  return frames
}

export async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export async function importGif(file: File): Promise<Frame[]> {
  const arrayBuffer = await file.arrayBuffer()
  const dataView = new DataView(arrayBuffer)

  if (dataView.getUint16(0) !== 0x4749) {
    throw new Error('Not a valid GIF file')
  }

  return parseGifFrames(arrayBuffer)
}

function parseGifFrames(arrayBuffer: ArrayBuffer): Frame[] {
  const frames: Frame[] = []
  const dataView = new DataView(arrayBuffer)
  let offset = 6

  const width = dataView.getUint16(offset, true)
  const height = dataView.getUint16(offset + 2, true)
  offset += 6

  const packed = dataView.getUint8(offset++)
  const gctFlag = (packed & 0x80) !== 0
  const gctSize = 2 << (packed & 0x07)
  const bgIndex = dataView.getUint8(offset++)
  offset++

  const gct: number[][] = []
  if (gctFlag) {
    for (let i = 0; i < gctSize; i++) {
      gct.push([
        dataView.getUint8(offset++),
        dataView.getUint8(offset++),
        dataView.getUint8(offset++)
      ])
    }
  }

  while (offset < dataView.byteLength) {
    const blockType = dataView.getUint8(offset++)

    if (blockType === 0x21) {
      const extType = dataView.getUint8(offset++)
      if (extType === 0xf9) {
        offset += dataView.getUint8(offset) + 1
        offset++
      } else {
        while (dataView.getUint8(offset) !== 0x00) {
          offset += dataView.getUint8(offset) + 1
        }
        offset++
      }
    } else if (blockType === 0x2c) {
      const frameLeft = dataView.getUint16(offset, true)
      const frameTop = dataView.getUint16(offset + 2, true)
      const frameWidth = dataView.getUint16(offset + 4, true)
      const frameHeight = dataView.getUint16(offset + 6, true)
      offset += 8

      const framePacked = dataView.getUint8(offset++)
      const lctFlag = (framePacked & 0x80) !== 0
      const lctSize = 2 << (framePacked & 0x07)

      const lct: number[][] = []
      if (lctFlag) {
        for (let i = 0; i < lctSize; i++) {
          lct.push([
            dataView.getUint8(offset++),
            dataView.getUint8(offset++),
            dataView.getUint8(offset++)
          ])
        }
      }

      const minCodeSize = dataView.getUint8(offset++)
      let blockSize = dataView.getUint8(offset++)
      const imageData: number[] = []

      while (blockSize > 0) {
        for (let i = 0; i < blockSize; i++) {
          imageData.push(dataView.getUint8(offset++))
        }
        blockSize = dataView.getUint8(offset++)
      }
      offset++

      const palette = lct.length > 0 ? lct : gct
      const pixels = decodeLZW(imageData, minCodeSize, frameWidth * frameHeight)

      const imageDataObj = new ImageData(frameWidth, frameHeight)
      for (let i = 0; i < pixels.length; i++) {
        const idx = i * 4
        const color = palette[pixels[i]]
        if (color) {
          imageDataObj.data[idx] = color[0]
          imageDataObj.data[idx + 1] = color[1]
          imageDataObj.data[idx + 2] = color[2]
          imageDataObj.data[idx + 3] = pixels[i] === bgIndex ? 0 : 255
        }
      }

      frames.push({
        id: Math.random().toString(36).substr(2, 9),
        duration: 100,
        layers: [
          {
            id: Math.random().toString(36).substr(2, 9),
            name: 'Layer 1',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            pixels: imageDataObj
          }
        ]
      })
    } else if (blockType === 0x3b) {
      break
    }
  }

  return frames
}

function decodeLZW(data: number[], minCodeSize: number, pixelCount: number): number[] {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1

  const dict: number[][] = []
  for (let i = 0; i < clearCode; i++) {
    dict.push([i])
  }
  dict[clearCode] = []
  dict[eoiCode] = []

  const pixels: number[] = []
  let bitPos = 0
  let code = 0
  let oldCode = -1

  while (pixels.length < pixelCount) {
    code = 0
    for (let i = 0; i < codeSize; i++) {
      const bytePos = Math.floor(bitPos / 8)
      const bit = bitPos % 8
      if (bytePos >= data.length) break
      if ((data[bytePos] & (1 << bit)) !== 0) {
        code |= 1 << i
      }
      bitPos++
    }

    if (code === clearCode) {
      codeSize = minCodeSize + 1
      nextCode = eoiCode + 1
      dict.length = clearCode + 2
      for (let i = 0; i < clearCode; i++) {
        dict[i] = [i]
      }
      oldCode = -1
      continue
    }

    if (code === eoiCode) break

    let output: number[]
    if (code < dict.length) {
      output = dict[code]
    } else if (code === nextCode && oldCode !== -1) {
      output = [...dict[oldCode], dict[oldCode][0]]
    } else {
      break
    }

    pixels.push(...output)

    if (oldCode !== -1 && nextCode < 4096) {
      dict[nextCode] = [...dict[oldCode], output[0]]
      nextCode++
      if (nextCode === 1 << codeSize && codeSize < 12) {
        codeSize++
      }
    }

    oldCode = code
  }

  return pixels.slice(0, pixelCount)
}
