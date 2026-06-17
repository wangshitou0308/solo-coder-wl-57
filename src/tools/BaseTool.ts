import type { Point, RGBA, Brush, SymmetryMode, ToolType } from '@/types'
import type { CanvasEngine } from '@/engine/CanvasEngine'
import { UndoManager } from '@/utils/UndoManager'
import { createDiffPatchFromRegion } from '@/utils/UndoManager'

export interface ToolEvent {
  x: number
  y: number
  pressure: number
  button: number
  shiftKey: boolean
  ctrlKey: boolean
  altKey: boolean
  targetPoint: Point
}

export abstract class BaseTool {
  protected abstract type: ToolType
  protected engine: CanvasEngine | null = null
  protected undoManager: UndoManager | null = null
  protected isDrawing: boolean = false
  protected lastPoint: Point | null = null
  protected startPoint: Point | null = null
  protected currentLayerId: string = ''
  protected currentFrameId: string = ''
  protected brush: Brush | null = null
  protected currentColor: RGBA | null = null
  protected symmetryMode: SymmetryMode = 'none'
  protected symmetryCenterX: number = 0
  protected symmetryCenterY: number = 0
  protected constraintAxis: 'none' | 'horizontal' | 'vertical' = 'none'

  constructor() {}

  setEngine(engine: CanvasEngine): void {
    this.engine = engine
  }

  setUndoManager(undoManager: UndoManager): void {
    this.undoManager = undoManager
  }

  setContext(layerId: string, frameId: string): void {
    this.currentLayerId = layerId
    this.currentFrameId = frameId
  }

  setBrush(brush: Brush): void {
    this.brush = brush
  }

  setColor(color: RGBA): void {
    this.currentColor = color
  }

  setSymmetry(mode: SymmetryMode, centerX: number, centerY: number): void {
    this.symmetryMode = mode
    this.symmetryCenterX = centerX
    this.symmetryCenterY = centerY
  }

  getType(): ToolType {
    return this.type
  }

  abstract handlePointerDown(event: ToolEvent): void
  abstract handlePointerMove(event: ToolEvent): void
  abstract handlePointerUp(event: ToolEvent): void
  abstract handlePointerLeave(event: ToolEvent): void

  protected beginAction(initialData: ImageData, actionType: 'pixel' | 'fill' | 'layer' | 'frame' = 'pixel'): void {
    if (!this.undoManager || !this.currentLayerId || !this.currentFrameId) return

    const patch = createDiffPatchFromRegion(
      initialData,
      0,
      0,
      initialData.width,
      initialData.height
    )

    this.undoManager.beginAction(actionType, this.currentLayerId, this.currentFrameId, patch)
  }

  protected commitAction(finalData: ImageData): void {
    if (!this.undoManager) return

    const patch = createDiffPatchFromRegion(
      finalData,
      0,
      0,
      finalData.width,
      finalData.height
    )

    this.undoManager.updateActionData(patch)
    this.undoManager.commitAction()
  }

  protected cancelAction(): void {
    if (this.undoManager) {
      this.undoManager.cancelAction()
    }
  }

  protected getConstrainedPoint(start: Point, current: Point): Point {
    if (this.constraintAxis === 'horizontal') {
      return { x: current.x, y: start.y }
    } else if (this.constraintAxis === 'vertical') {
      return { x: start.x, y: current.y }
    }
    return current
  }

  protected updateConstraint(event: ToolEvent, start: Point): void {
    if (event.shiftKey) {
      const dx = Math.abs(event.targetPoint.x - start.x)
      const dy = Math.abs(event.targetPoint.y - start.y)
      if (dx > dy) {
        this.constraintAxis = 'horizontal'
      } else {
        this.constraintAxis = 'vertical'
      }
    } else {
      this.constraintAxis = 'none'
    }
  }

  renderPreview(event: ToolEvent): void {
    if (!this.engine || !this.brush || !this.currentColor) return

    this.engine.renderPreview(
      null,
      this.brush,
      this.symmetryMode,
      this.symmetryCenterX,
      this.symmetryCenterY,
      event.targetPoint.x,
      event.targetPoint.y
    )
  }

  clearPreview(): void {
    if (this.engine) {
      this.engine.clearPreview()
    }
  }

  destroy(): void {
    this.engine = null
    this.undoManager = null
    this.isDrawing = false
    this.lastPoint = null
    this.startPoint = null
  }
}
