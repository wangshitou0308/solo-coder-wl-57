import { BaseTool, type ToolEvent } from './BaseTool'
import type { ToolType } from '@/types'
import { applyJitter } from '@/utils/symmetry'

export class EraserTool extends BaseTool {
  protected type: ToolType = 'eraser'
  private initialImageData: ImageData | null = null

  handlePointerDown(event: ToolEvent): void {
    if (!this.engine || !this.brush) return

    this.isDrawing = true
    this.startPoint = { ...event.targetPoint }
    this.lastPoint = { ...event.targetPoint }
    this.constraintAxis = 'none'

    const activeLayer = this.engine.getActiveLayer()
    if (!activeLayer || !activeLayer.pixels) return

    this.initialImageData = new ImageData(
      new Uint8ClampedArray(activeLayer.pixels.data),
      activeLayer.pixels.width,
      activeLayer.pixels.height
    )

    this.beginAction(this.initialImageData, 'pixel')

    const jitteredPoint = applyJitter(
      event.targetPoint.x,
      event.targetPoint.y,
      this.brush.jitter,
      this.brush.size
    )

    this.engine.drawPixel(
      jitteredPoint.x,
      jitteredPoint.y,
      { r: 0, g: 0, b: 0, a: 0 },
      this.brush,
      this.symmetryMode,
      this.symmetryCenterX,
      this.symmetryCenterY,
      true
    )

    this.engine.scheduleRender()
  }

  handlePointerMove(event: ToolEvent): void {
    if (!this.isDrawing || !this.engine || !this.brush || !this.startPoint) {
      this.renderPreview(event)
      return
    }

    this.updateConstraint(event, this.startPoint)

    const constrainedPoint = this.getConstrainedPoint(this.startPoint, event.targetPoint)

    const startJittered = this.lastPoint
      ? applyJitter(this.lastPoint.x, this.lastPoint.y, this.brush.jitter, this.brush.size)
      : applyJitter(constrainedPoint.x, constrainedPoint.y, this.brush.jitter, this.brush.size)

    const endJittered = applyJitter(
      constrainedPoint.x,
      constrainedPoint.y,
      this.brush.jitter,
      this.brush.size
    )

    if (this.lastPoint) {
      this.engine.drawLine(
        startJittered.x,
        startJittered.y,
        endJittered.x,
        endJittered.y,
        { r: 0, g: 0, b: 0, a: 0 },
        this.brush,
        this.symmetryMode,
        this.symmetryCenterX,
        this.symmetryCenterY,
        true
      )
    } else {
      this.engine.drawPixel(
        endJittered.x,
        endJittered.y,
        { r: 0, g: 0, b: 0, a: 0 },
        this.brush,
        this.symmetryMode,
        this.symmetryCenterX,
        this.symmetryCenterY,
        true
      )
    }

    this.lastPoint = { ...constrainedPoint }
    this.engine.scheduleRender()
  }

  handlePointerUp(event: ToolEvent): void {
    if (!this.isDrawing || !this.engine) return

    const activeLayer = this.engine.getActiveLayer()
    if (activeLayer && activeLayer.pixels && this.initialImageData) {
      this.commitAction(activeLayer.pixels)
    }

    this.isDrawing = false
    this.lastPoint = null
    this.startPoint = null
    this.initialImageData = null
    this.constraintAxis = 'none'
    this.clearPreview()
  }

  handlePointerLeave(event: ToolEvent): void {
    if (this.isDrawing) {
      this.handlePointerUp(event)
    }
    this.clearPreview()
  }

  renderPreview(event: ToolEvent): void {
    if (!this.engine || !this.brush) return

    this.engine.renderPreview(
      [{ x: event.targetPoint.x, y: event.targetPoint.y, color: { r: 255, g: 255, b: 255, a: 0.3 } }],
      this.brush,
      this.symmetryMode,
      this.symmetryCenterX,
      this.symmetryCenterY
    )
  }
}
