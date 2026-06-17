import { create } from 'zustand'
import type { Layer, LayerChange } from '@/types'
import { generateId } from '@/utils/db'
import { createEmptyImageData, copyImageData } from '@/utils/color'
import { useProjectStore } from './useProjectStore'
import { useAnimationStore } from './useAnimationStore'

interface LayerStore {
  currentLayerId: string | null
  getCurrentLayers: () => Layer[]
  getCurrentLayer: () => Layer | null
  setCurrentLayer: (layerId: string) => void
  addLayer: () => void
  deleteLayer: (layerId: string) => void
  duplicateLayer: (layerId: string) => void
  reorderLayer: (fromIndex: number, toIndex: number) => void
  mergeLayers: (sourceId: string, targetId: string) => void
  setLayerOpacity: (layerId: string, opacity: number) => void
  setLayerBlendMode: (layerId: string, mode: GlobalCompositeOperation) => void
  setLayerLocked: (layerId: string, locked: boolean) => void
  setLayerVisible: (layerId: string, visible: boolean) => void
  setLayerName: (layerId: string, name: string) => void
  updateLayerPixels: (layerId: string, pixels: ImageData) => void
  applyToAllFrames: (layerChange: LayerChange) => void
  updateLayerInFrame: (frameIndex: number, layerId: string, updates: Partial<Layer>) => void
}

export const useLayerStore = create<LayerStore>((set, get) => ({
  currentLayerId: null,

  getCurrentLayers: () => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project || !project.frames[currentFrameIndex]) return []
    return project.frames[currentFrameIndex].layers
  },

  getCurrentLayer: () => {
    const layers = get().getCurrentLayers()
    const { currentLayerId } = get()
    return layers.find((l) => l.id === currentLayerId) || layers[0] || null
  },

  setCurrentLayer: (layerId) => set({ currentLayerId: layerId }),

  addLayer: () => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayer: Layer = {
      id: generateId(),
      name: `Layer ${frame.layers.length + 1}`,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
      pixels: createEmptyImageData(project.width, project.height)
    }

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = {
      ...frame,
      layers: [newLayer, ...frame.layers]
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

    set({ currentLayerId: newLayer.id })
    useProjectStore.getState().markDirty()
  },

  deleteLayer: (layerId) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    if (frame.layers.length <= 1) return

    const newLayers = frame.layers.filter((l) => l.id !== layerId)
    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    const remaining = newLayers[0]
    if (remaining) {
      set({ currentLayerId: remaining.id })
    }
    useProjectStore.getState().markDirty()
  },

  duplicateLayer: (layerId) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const sourceLayer = frame.layers.find((l) => l.id === layerId)
    if (!sourceLayer) return

    const newLayer: Layer = {
      ...sourceLayer,
      id: generateId(),
      name: `${sourceLayer.name} Copy`,
      pixels: sourceLayer.pixels ? copyImageData(sourceLayer.pixels) : null
    }

    const layerIndex = frame.layers.findIndex((l) => l.id === layerId)
    const newLayers = [...frame.layers]
    newLayers.splice(layerIndex + 1, 0, newLayer)

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    set({ currentLayerId: newLayer.id })
    useProjectStore.getState().markDirty()
  },

  reorderLayer: (fromIndex, toIndex) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = [...frame.layers]
    const [removed] = newLayers.splice(fromIndex, 1)
    newLayers.splice(toIndex, 0, removed)

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  mergeLayers: (sourceId, targetId) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const sourceLayer = frame.layers.find((l) => l.id === sourceId)
    const targetLayer = frame.layers.find((l) => l.id === targetId)

    if (!sourceLayer || !targetLayer || !sourceLayer.pixels || !targetLayer.pixels) return

    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = project.width
    tempCanvas.height = project.height
    const tempCtx = tempCanvas.getContext('2d')
    if (!tempCtx) return

    tempCtx.putImageData(targetLayer.pixels, 0, 0)
    tempCtx.globalAlpha = sourceLayer.opacity
    tempCtx.globalCompositeOperation = sourceLayer.blendMode
    tempCtx.putImageData(sourceLayer.pixels, 0, 0)

    const mergedPixels = tempCtx.getImageData(0, 0, project.width, project.height)
    const updatedTarget: Layer = {
      ...targetLayer,
      pixels: mergedPixels
    }

    const newLayers = frame.layers
      .filter((l) => l.id !== sourceId)
      .map((l) => (l.id === targetId ? updatedTarget : l))

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

    useProjectStore.setState((state) => ({
      currentProject: state.currentProject
        ? {
            ...state.currentProject,
            frames: newFrames,
            updatedAt: Date.now()
          }
        : null
    }))

    set({ currentLayerId: targetId })
    useProjectStore.getState().markDirty()
  },

  setLayerOpacity: (layerId, opacity) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) =>
      l.id === layerId ? { ...l, opacity: Math.max(0, Math.min(1, opacity)) } : l
    )

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  setLayerBlendMode: (layerId, mode) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) => (l.id === layerId ? { ...l, blendMode: mode } : l))

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  setLayerLocked: (layerId, locked) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) => (l.id === layerId ? { ...l, locked } : l))

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  setLayerVisible: (layerId, visible) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) => (l.id === layerId ? { ...l, visible } : l))

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  setLayerName: (layerId, name) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) => (l.id === layerId ? { ...l, name } : l))

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  updateLayerPixels: (layerId, pixels) => {
    const project = useProjectStore.getState().currentProject
    const { currentFrameIndex } = useAnimationStore.getState()
    if (!project) return

    const frame = project.frames[currentFrameIndex]
    const newLayers = frame.layers.map((l) =>
      l.id === layerId ? { ...l, pixels } : l
    )

    const newFrames = [...project.frames]
    newFrames[currentFrameIndex] = { ...frame, layers: newLayers }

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

  applyToAllFrames: (layerChange) => {
    const project = useProjectStore.getState().currentProject
    if (!project) return

    const { type, layerId, value } = layerChange
    const newFrames = project.frames.map((frame) => {
      const newLayers = frame.layers.map((layer) => {
        if (layer.id === layerId) {
          switch (type) {
            case 'opacity':
              return { ...layer, opacity: value as number }
            case 'blendMode':
              return { ...layer, blendMode: value as GlobalCompositeOperation }
            case 'visible':
              return { ...layer, visible: value as boolean }
            case 'locked':
              return { ...layer, locked: value as boolean }
            case 'name':
              return { ...layer, name: value as string }
            default:
              return layer
          }
        }
        return layer
      })
      return { ...frame, layers: newLayers }
    })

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

  updateLayerInFrame: (frameIndex, layerId, updates) => {
    const project = useProjectStore.getState().currentProject
    if (!project || !project.frames[frameIndex]) return

    const frame = project.frames[frameIndex]
    const newLayers = frame.layers.map((l) =>
      l.id === layerId ? { ...l, ...updates } : l
    )

    const newFrames = [...project.frames]
    newFrames[frameIndex] = { ...frame, layers: newLayers }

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
  }
}))
