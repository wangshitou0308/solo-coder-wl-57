import { BaseTool, type ToolEvent } from './BaseTool'
import type { ToolType, RGBA } from '@/types'
import { createDiffPatchFromRegion } from '@/utils/UndoManager'

export class FillTool extends BaseTool {
  protected type: ToolType = 'fill'
  private tolerance: number = 0

  setTolerance(tolerance: number): void {
    this.tolerance = Math.max(0, Math.min(255, tolerance))
  }

  handlePointerDown(event: ToolEvent): void {
    if (!this.engine || !this.currentColor) return

    const activeLayer = this.engine.getActiveLayer()
    if (!activeLayer || !activeLayer.pixels || activeLayer.locked) return

    const initialImageData = new ImageData(
      new Uint8ClampedArray(activeLayer.pixels.data),
      activeLayer.pixels.width,
      activeLayer.pixels.height
    )

    const result = this.engine.floodFillAt(
      event.targetPoint.x,
      event.targetPoint.y,
      this.currentColor,
      this.tolerance
    )

    if (result && result.pixels.length > 0) {
      const initialPatch = createDiffPatchFromRegion(
        initialImageData,
        result.minX,
        result.minY,
        result.maxX - result.minX + 1,
        result.maxY - result.minY + 1
      )

      const finalPatch = createDiffPatchFromRegion(
        activeLayer.pixels,
        result.minX,
        result.minY,
        result.maxX - result.minX + 1,
        result.maxY - result.minY + 1
      )

      if (this.undoManager && this.currentLayerId && this.currentFrameId) {
        this.undoManager.beginAction('fill', this.currentLayerId, this.currentFrameId, initialPatch)
        this.undoManager.updateActionData(finalPatch)
        this.undoManager.commitAction()
      }

      this.engine.scheduleRender()
    }
  }

  handlePointerMove(event: ToolEvent): void {
    this.renderPreview(event)
  }

  handlePointerUp(event: ToolEvent): void {
    this.clearPreview()
  }

  handlePointerLeave(event: ToolEvent): void {
    this.clearPreview()
  }

  renderPreview(event: ToolEvent): void {
    if (!this.engine || !this.currentColor) return

    const previewColor: RGBA = {
      r: this.currentColor.r,
      g: this.currentColor.g,
      b: this.currentColor.b,
      a: 0.5
    }

    this.engine.renderPreview(
      [{ x: event.targetPoint.x, y: event.targetPoint.y, color: previewColor }],
      { size: 1, shape: 'square', jitter: 0 },
      'none',
      0,
      0
    )
  }
}
