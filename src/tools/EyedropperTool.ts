import { BaseTool, type ToolEvent } from './BaseTool'
import type { ToolType, RGBA } from '@/types'

export interface EyedropperCallback {
  (color: RGBA): void
}

export class EyedropperTool extends BaseTool {
  protected type: ToolType = 'eyedropper'
  private onColorPick: EyedropperCallback | null = null

  setOnColorPick(callback: EyedropperCallback | null): void {
    this.onColorPick = callback
  }

  handlePointerDown(event: ToolEvent): void {
    if (!this.engine) return

    const color = this.getColorAtPoint(event.targetPoint.x, event.targetPoint.y)
    if (color && this.onColorPick) {
      this.onColorPick(color)
    }
  }

  handlePointerMove(event: ToolEvent): void {
    if (!this.engine) return

    const color = this.getColorAtPoint(event.targetPoint.x, event.targetPoint.y)
    if (color) {
      this.renderPreviewWithColor(event, color)
    }
  }

  handlePointerUp(event: ToolEvent): void {
    this.clearPreview()
  }

  handlePointerLeave(event: ToolEvent): void {
    this.clearPreview()
  }

  private getColorAtPoint(x: number, y: number): RGBA | null {
    if (!this.engine) return null

    const layers = this.engine.getLayers()
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i]
      if (!layer.visible || !layer.pixels) continue

      const color = this.engine.getPixelAt(layer.pixels, x, y)
      if (color && color.a > 0) {
        return color
      }
    }

    return null
  }

  private renderPreviewWithColor(event: ToolEvent, color: RGBA): void {
    if (!this.engine || !this.brush) return

    this.engine.renderPreview(
      [{ x: event.targetPoint.x, y: event.targetPoint.y, color: { ...color, a: 1 } }],
      this.brush,
      'none',
      0,
      0
    )
  }

  renderPreview(event: ToolEvent): void {
    const color = this.getColorAtPoint(event.targetPoint.x, event.targetPoint.y)
    if (color) {
      this.renderPreviewWithColor(event, color)
    }
  }
}
