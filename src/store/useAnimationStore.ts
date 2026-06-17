import { create } from 'zustand'
import type { Frame, Layer, OnionSkinConfig, LayerChange } from '@/types'
import { generateId } from '@/utils/db'
import { createEmptyImageData, copyImageData } from '@/utils/color'
import { useProjectStore } from './useProjectStore'

interface AnimationStore {
  currentFrameIndex: number
  isPlaying: boolean
  fps: number
  onionSkin: OnionSkinConfig
  playMode: 'loop' | 'pingpong' | 'once'
  playbackDirection: 1 | -1
  setCurrentFrame: (index: number) => void
  setFps: (fps: number) => void
  setPlaying: (playing: boolean) => void
  togglePlaying: () => void
  setPlayMode: (mode: 'loop' | 'pingpong' | 'once') => void
  setOnionSkin: (config: Partial<OnionSkinConfig>) => void
  addFrame: (afterIndex?: number) => void
  deleteFrame: (index: number) => void
  duplicateFrame: (index: number) => void
  reorderFrame: (fromIndex: number, toIndex: number) => void
  setFrameDuration: (index: number, duration: number) => void
  batchSetDuration: (startIndex: number, endIndex: number, duration: number) => void
  reverseFrames: (startIndex: number, endIndex: number) => void
  copyFrameRange: (startIndex: number, endIndex: number, targetIndex: number) => void
  stepFrame: (direction: 1 | -1) => void
  gotoFrame: (index: number) => void
  generateFrameThumbnail: (frame: Frame) => string | undefined
  updateFrameThumbnail: (index: number) => void
}

export const useAnimationStore = create<AnimationStore>((set, get) => ({
  currentFrameIndex: 0,
  isPlaying: false,
  fps: 12,
  onionSkin: {
    enabled: false,
    prevFrames: 2,
    nextFrames: 2,
    opacity: 0.3,
    colorTint: true
  },
  playMode: 'loop',
  playbackDirection: 1,

  setCurrentFrame: (index) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return
    const clamped = Math.max(0, Math.min(index, project.frames.length - 1))
    set({ currentFrameIndex: clamped })
  },

  setFps: (fps) => set({ fps: Math.max(1, Math.min(60, fps)) }),

  setPlaying: (playing) => set({ isPlaying: playing, playbackDirection: 1 }),

  togglePlaying: () => set((state) => ({ isPlaying: !state.isPlaying })),

  setPlayMode: (mode) => set({ playMode: mode }),

  setOnionSkin: (config) =>
    set((state) => ({
      onionSkin: { ...state.onionSkin, ...config }
    })),

  addFrame: (afterIndex) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const insertIndex = afterIndex !== undefined ? afterIndex + 1 : project.frames.length
    const referenceFrame = afterIndex !== undefined
      ? project.frames[afterIndex]
      : project.frames[project.frames.length - 1]

    const newLayers: Layer[] = referenceFrame.layers.map((layer) => ({
      ...layer,
      id: generateId(),
      pixels: layer.pixels
        ? createEmptyImageData(layer.pixels.width, layer.pixels.height)
        : null
    }))

    const newFrame: Frame = {
      id: generateId(),
      duration: referenceFrame?.duration || 100,
      layers: newLayers
    }

    const newFrames = [...project.frames]
    newFrames.splice(insertIndex, 0, newFrame)

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    set({ currentFrameIndex: insertIndex })
    useProjectStore.getState().markDirty()
  },

  deleteFrame: (index) => {
    const project = useProjectStore.getState().currentProject
    if (!project || project.frames.length <= 1) return

    const newFrames = project.frames.filter((_, i) => i !== index)
    const newIndex = Math.min(index, newFrames.length - 1)

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    set({ currentFrameIndex: newIndex })
    useProjectStore.getState().markDirty()
  },

  duplicateFrame: (index) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const sourceFrame = project.frames[index]
    const newLayers: Layer[] = sourceFrame.layers.map((layer) => ({
      ...layer,
      id: generateId(),
      pixels: layer.pixels ? copyImageData(layer.pixels) : null
    }))

    const newFrame: Frame = {
      id: generateId(),
      duration: sourceFrame.duration,
      layers: newLayers
    }

    const newFrames = [...project.frames]
    newFrames.splice(index + 1, 0, newFrame)

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    set({ currentFrameIndex: index + 1 })
    useProjectStore.getState().markDirty()
  },

  reorderFrame: (fromIndex, toIndex) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const newFrames = [...project.frames]
    const [removed] = newFrames.splice(fromIndex, 1)
    newFrames.splice(toIndex, 0, removed)

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    useProjectStore.getState().markDirty()
  },

  setFrameDuration: (index, duration) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const newFrames = [...project.frames]
    newFrames[index] = { ...newFrames[index], duration }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    useProjectStore.getState().markDirty()
  },

  batchSetDuration: (startIndex, endIndex, duration) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const newFrames = project.frames.map((frame, i) =>
      i >= startIndex && i <= endIndex ? { ...frame, duration } : frame
    )

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    useProjectStore.getState().markDirty()
  },

  reverseFrames: (startIndex, endIndex) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const range = project.frames.slice(startIndex, endIndex + 1)
    const reversed = range.reverse()
    const newFrames = [...project.frames]
    for (let i = 0; i < reversed.length; i++) {
      newFrames[startIndex + i] = reversed[i]
    }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    useProjectStore.getState().markDirty()
  },

  copyFrameRange: (startIndex, endIndex, targetIndex) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const range = project.frames.slice(startIndex, endIndex + 1)
    const copied = range.map((frame) => ({
      ...frame,
      id: generateId(),
      layers: frame.layers.map((layer) => ({
        ...layer,
        id: generateId(),
        pixels: layer.pixels ? copyImageData(layer.pixels) : null
      }))
    }))

    const newFrames = [...project.frames]
    newFrames.splice(targetIndex, 0, ...copied)

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    useProjectStore.getState().markDirty()
  },

  stepFrame: (direction) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const { currentFrameIndex, playMode } = get()
    let newIndex = currentFrameIndex + direction
    const maxIndex = project.frames.length - 1

    if (newIndex < 0) {
      if (playMode === 'loop') {
        newIndex = maxIndex
      } else if (playMode === 'pingpong') {
        newIndex = 0
        set({ playbackDirection: 1 })
      } else {
        set({ isPlaying: false })
        return
      }
    } else if (newIndex > maxIndex) {
      if (playMode === 'loop') {
        newIndex = 0
      } else if (playMode === 'pingpong') {
        newIndex = maxIndex
        set({ playbackDirection: -1 })
      } else {
        set({ isPlaying: false })
        return
      }
    }

    set({ currentFrameIndex: newIndex })
  },

  gotoFrame: (index) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return
    const clamped = Math.max(0, Math.min(index, project.frames.length - 1))
    set({ currentFrameIndex: clamped })
  },

  generateFrameThumbnail: (frame) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return undefined

    const canvas = document.createElement('canvas')
    const size = 64
    canvas.width = project.width
    canvas.height = project.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    for (const layer of frame.layers) {
      if (!layer.visible || !layer.pixels) continue
      ctx.globalAlpha = layer.opacity
      ctx.globalCompositeOperation = layer.blendMode
      ctx.putImageData(layer.pixels, 0, 0)
    }

    const thumbCanvas = document.createElement('canvas')
    thumbCanvas.width = size
    thumbCanvas.height = size
    const thumbCtx = thumbCanvas.getContext('2d')
    if (!thumbCtx) return undefined

    thumbCtx.imageSmoothingEnabled = false
    const scale = size / Math.max(project.width, project.height)
    const offsetX = (size - project.width * scale) / 2
    const offsetY = (size - project.height * scale) / 2
    thumbCtx.drawImage(canvas, offsetX, offsetY, project.width * scale, project.height * scale)

    return thumbCanvas.toDataURL('image/png', 0.6)
  },

  updateFrameThumbnail: (index) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const thumbnail = get().generateFrameThumbnail(project.frames[index])
    const newFrames = [...project.frames]
    newFrames[index] = { ...newFrames[index], thumbnail }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))
  }
}))
