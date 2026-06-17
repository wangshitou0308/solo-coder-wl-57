import { useEffect, useRef, useState, useCallback } from 'react'
import type { CanvasEngine } from '@/engine/CanvasEngine'
import { ToolManager, type ToolEvent } from '@/tools'
import { UndoManager } from '@/utils/UndoManager'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLayerStore } from '@/store/useLayerStore'
import { useAnimationStore } from '@/store/useAnimationStore'
import { useProjectStore } from '@/store/useProjectStore'
import type { Layer, Frame } from '@/types'

export interface UseCanvasOptions {
  containerRef: React.RefObject<HTMLElement>
  width: number
  height: number
}

export function useCanvas(options: UseCanvasOptions) {
  const { containerRef, width, height } = options
  const engineRef = useRef<CanvasEngine | null>(null)
  const toolManagerRef = useRef<ToolManager | null>(null)
  const undoManagerRef = useRef<UndoManager | null>(null)
  const [isReady, setIsReady] = useState(false)

  const canvasState = useCanvasStore()
  const layerState = useLayerStore()
  const animationState = useAnimationStore()
  const projectState = useProjectStore()

  const getCurrentFrame = useCallback(() => {
    const project = projectState.currentProject
    if (!project) return null
    return project.frames[animationState.currentFrameIndex] || null
  }, [projectState.currentProject, animationState.currentFrameIndex])

  const initEngine = useCallback(async () => {
    if (!containerRef.current || engineRef.current) return

    const { CanvasEngine } = await import('@/engine/CanvasEngine')
    const engine = new CanvasEngine(containerRef.current, {
      width,
      height,
      zoom: canvasState.zoom,
      panX: canvasState.panX,
      panY: canvasState.panY,
      showGrid: canvasState.showGrid
    })

    engineRef.current = engine

    const undoManager = new UndoManager(50)
    undoManagerRef.current = undoManager

    const toolManager = new ToolManager()
    toolManager.setEngine(engine)
    toolManager.setUndoManager(undoManager)
    toolManager.setBrush(canvasState.brush)
    toolManager.setColor(canvasState.currentColor)
    toolManager.setSymmetry(
      canvasState.symmetryMode,
      canvasState.symmetryCenterX,
      canvasState.symmetryCenterY
    )
    toolManagerRef.current = toolManager

    setupEventListeners(engine, toolManager)
    setIsReady(true)
  }, [containerRef, width, height, canvasState])

  const setupEventListeners = (engine: CanvasEngine, toolManager: ToolManager) => {
    const canvas = engine.getPreviewCanvas()
    if (!canvas) return

    const createToolEvent = (e: PointerEvent): ToolEvent => {
      const point = engine.screenToPixel(e.clientX, e.clientY)
      return {
        x: e.clientX,
        y: e.clientY,
        pressure: e.pressure || 1,
        button: e.button,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        targetPoint: point
      }
    }

    const handlePointerDown = (e: PointerEvent) => {
      e.preventDefault()
      canvas.setPointerCapture(e.pointerId)

      const activeLayer = layerState.getCurrentLayer()
      const currentFrame = getCurrentFrame()

      if (activeLayer && currentFrame) {
        toolManager.setContext(activeLayer.id, currentFrame.id)
        toolManager.handlePointerDown(createToolEvent(e))
        updateLayerFromEngine()
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      e.preventDefault()
      toolManager.handlePointerMove(createToolEvent(e))

      if (e.buttons === 1) {
        updateLayerFromEngine()
      }
    }

    const handlePointerUp = (e: PointerEvent) => {
      e.preventDefault()
      canvas.releasePointerCapture(e.pointerId)
      toolManager.handlePointerUp(createToolEvent(e))
      updateLayerFromEngine()
      engine.scheduleRender()
    }

    const handlePointerLeave = (e: PointerEvent) => {
      toolManager.handlePointerLeave(createToolEvent(e))
    }

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY > 0 ? -1 : 1
      const newZoom = Math.max(1, Math.min(64, canvasState.zoom + delta * 2))
      canvasState.setZoom(newZoom)
      engine.setZoom(newZoom)
    }

    canvas.addEventListener('pointerdown', handlePointerDown)
    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerup', handlePointerUp)
    canvas.addEventListener('pointerleave', handlePointerLeave)
    canvas.addEventListener('wheel', handleWheel, { passive: false })

    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerup', handlePointerUp)
      canvas.removeEventListener('pointerleave', handlePointerLeave)
      canvas.removeEventListener('wheel', handleWheel)
    }
  }

  const updateLayerFromEngine = useCallback(() => {
    if (!engineRef.current) return

    const engine = engineRef.current
    const activeLayer = layerState.getCurrentLayer()
    const engineActiveLayer = engine.getActiveLayer()

    if (activeLayer && engineActiveLayer && engineActiveLayer.pixels) {
      const newPixels = new ImageData(
        new Uint8ClampedArray(engineActiveLayer.pixels.data),
        engineActiveLayer.pixels.width,
        engineActiveLayer.pixels.height
      )
      layerState.updateLayerPixels(activeLayer.id, newPixels)
    }
  }, [layerState])

  const render = useCallback((layers: Layer[], frames: Frame[], currentFrameIndex: number) => {
    if (!engineRef.current) return

    const engine = engineRef.current
    engine.setLayers(layers)

    const activeLayer = layerState.getCurrentLayer()
    if (activeLayer) {
      engine.setActiveLayerId(activeLayer.id)
    }

    engine.renderAll(
      layers,
      frames,
      currentFrameIndex,
      animationState.onionSkin
    )
  }, [layerState.getCurrentLayer, animationState.onionSkin])

  const undo = useCallback(() => {
    if (!undoManagerRef.current || !engineRef.current) return false

    const action = undoManagerRef.current.undo()
    if (!action) return false

    applyHistoryAction(action, true)
    return true
  }, [])

  const redo = useCallback(() => {
    if (!undoManagerRef.current || !engineRef.current) return false

    const action = undoManagerRef.current.redo()
    if (!action) return false

    applyHistoryAction(action, false)
    return true
  }, [])

  const applyHistoryAction = (action: any, isUndo: boolean) => {
    if (!engineRef.current) return

    const engine = engineRef.current
    const data = isUndo ? action.previousData : action.newData
    const layers = layerState.getCurrentLayers()
    const activeLayer = layers.find(l => l.id === action.layerId)

    if (activeLayer && activeLayer.pixels) {
      const targetData = activeLayer.pixels.data
      for (let y = 0; y < data.height; y++) {
        for (let x = 0; x < data.width; x++) {
          const sourceIdx = (y * data.width + x) * 4
          const targetX = data.x + x
          const targetY = data.y + y
          const targetIdx = (targetY * activeLayer.pixels!.width + targetX) * 4

          if (targetX >= 0 && targetX < activeLayer.pixels!.width &&
              targetY >= 0 && targetY < activeLayer.pixels!.height) {
            targetData[targetIdx] = data.data[sourceIdx]
            targetData[targetIdx + 1] = data.data[sourceIdx + 1]
            targetData[targetIdx + 2] = data.data[sourceIdx + 2]
            targetData[targetIdx + 3] = data.data[sourceIdx + 3]
          }
        }
      }

      layerState.updateLayerPixels(activeLayer.id, activeLayer.pixels)
      engine.renderLayer(activeLayer)
      engine.scheduleRender()
    }
  }

  const setTool = useCallback((toolType: any) => {
    toolManagerRef.current?.setCurrentTool(toolType)
    canvasState.setCurrentTool(toolType)
  }, [canvasState])

  const setBrush = useCallback((brush: any) => {
    canvasState.setBrush(brush)
    toolManagerRef.current?.setBrush({ ...canvasState.brush, ...brush })
  }, [canvasState])

  const setColor = useCallback((color: any) => {
    canvasState.setCurrentColor(color)
    toolManagerRef.current?.setColor(color)
  }, [canvasState])

  const setSymmetry = useCallback((mode: any, centerX?: number, centerY?: number) => {
    canvasState.setSymmetryMode(mode)
    if (centerX !== undefined && centerY !== undefined) {
      canvasState.setSymmetryCenter(centerX, centerY)
    }
    toolManagerRef.current?.setSymmetry(
      mode,
      canvasState.symmetryCenterX,
      canvasState.symmetryCenterY
    )
  }, [canvasState])

  const setZoom = useCallback((zoom: number) => {
    canvasState.setZoom(zoom)
    engineRef.current?.setZoom(zoom)
  }, [canvasState])

  const setPan = useCallback((x: number, y: number) => {
    canvasState.setPan(x, y)
    engineRef.current?.setPan(x, y)
  }, [canvasState])

  const setShowGrid = useCallback((show: boolean) => {
    canvasState.setShowGrid(show)
    engineRef.current?.setShowGrid(show)
  }, [canvasState])

  const setCanvasSize = useCallback((width: number, height: number) => {
    canvasState.setCanvasSize(width, height)
    engineRef.current?.setSize(width, height)
  }, [canvasState])

  const resetView = useCallback(() => {
    canvasState.resetView()
    if (engineRef.current) {
      engineRef.current.setZoom(canvasState.zoom)
      engineRef.current.setPan(canvasState.panX, canvasState.panY)
    }
  }, [canvasState])

  const canUndo = useCallback(() => {
    return undoManagerRef.current?.canUndo() || false
  }, [])

  const canRedo = useCallback(() => {
    return undoManagerRef.current?.canRedo() || false
  }, [])

  const getEngine = useCallback(() => {
    return engineRef.current
  }, [])

  const getToolManager = useCallback(() => {
    return toolManagerRef.current
  }, [])

  const getUndoManager = useCallback(() => {
    return undoManagerRef.current
  }, [])

  useEffect(() => {
    initEngine()

    return () => {
      if (engineRef.current) {
        engineRef.current.destroy()
        engineRef.current = null
      }
      if (toolManagerRef.current) {
        toolManagerRef.current.destroy()
        toolManagerRef.current = null
      }
      undoManagerRef.current = null
      setIsReady(false)
    }
  }, [initEngine])

  useEffect(() => {
    if (toolManagerRef.current) {
      toolManagerRef.current.setBrush(canvasState.brush)
      toolManagerRef.current.setColor(canvasState.currentColor)
      toolManagerRef.current.setSymmetry(
        canvasState.symmetryMode,
        canvasState.symmetryCenterX,
        canvasState.symmetryCenterY
      )
    }
  }, [canvasState.brush, canvasState.currentColor, canvasState.symmetryMode, canvasState.symmetryCenterX, canvasState.symmetryCenterY])

  return {
    isReady,
    render,
    undo,
    redo,
    canUndo,
    canRedo,
    setTool,
    setBrush,
    setColor,
    setSymmetry,
    setZoom,
    setPan,
    setShowGrid,
    setCanvasSize,
    resetView,
    getEngine,
    getToolManager,
    getUndoManager
  }
}
