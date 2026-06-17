import { BaseTool, type ToolEvent } from './BaseTool'
import type { ToolType, Selection } from '@/types'

export interface MarqueeCallback {
  (selection: Selection | null): void
}

export class MarqueeTool extends BaseTool {
  protected type: ToolType = 'marquee'
  private selection: Selection | null = null
  private onSelectionChange: MarqueeCallback | null = null
  private shape: 'rectangle' | 'ellipse' = 'rectangle'

  setShape(shape: 'rectangle' | 'ellipse'): void {
    this.shape = shape
  }

  setOnSelectionChange(callback: MarqueeCallback | null): void {
    this.onSelectionChange = callback
  }

  getSelection(): Selection | null {
    return this.selection
  }

  clearSelection(): void {
    this.selection = null
    if (this.onSelectionChange) {
      this.onSelectionChange(null)
    }
    this.clearPreview()
  }

  handlePointerDown(event: ToolEvent): void {
    if (!this.engine) return

    this.isDrawing = true
    this.startPoint = { ...event.targetPoint }
    this.lastPoint = { ...event.targetPoint }

    this.selection = {
      x: event.targetPoint.x,
      y: event.targetPoint.y,
      width: 1,
      height: 1,
      shape: this.shape
    }

    if (this.onSelectionChange) {
      this.onSelectionChange(this.selection)
    }

    this.renderPreview(event)
  }

  handlePointerMove(event: ToolEvent): void {
    if (!this.isDrawing || !this.engine || !this.startPoint) {
      return
    }

    this.updateConstraint(event, this.startPoint)
    const constrainedPoint = this.getConstrainedPoint(this.startPoint, event.targetPoint)

    const x = Math.min(this.startPoint.x, constrainedPoint.x)
    const y = Math.min(this.startPoint.y, constrainedPoint.y)
    const width = Math.abs(constrainedPoint.x - this.startPoint.x) + 1
    const height = Math.abs(constrainedPoint.y - this.startPoint.y) + 1

    this.selection = {
      x,
      y,
      width,
      height,
      shape: this.shape
    }

    this.lastPoint = { ...constrainedPoint }

    if (this.onSelectionChange) {
      this.onSelectionChange(this.selection)
    }

    this.renderSelectionPreview()
  }

  handlePointerUp(event: ToolEvent): void {
    if (!this.isDrawing || !this.selection) return

    if (this.selection.width < 2 || this.selection.height < 2) {
      this.selection = null
      if (this.onSelectionChange) {
        this.onSelectionChange(null)
      }
    }

    this.isDrawing = false
    this.startPoint = null
    this.lastPoint = null
    this.constraintAxis = 'none'
  }

  handlePointerLeave(event: ToolEvent): void {
    if (this.isDrawing) {
      this.handlePointerUp(event)
    }
  }

  private renderSelectionPreview(): void {
    if (!this.engine || !this.selection) return

    const { x, y, width, height, shape } = this.selection
    const ctx = this.engine.getPreviewCanvas().getContext('2d')!
    const canvas = this.engine.getPreviewCanvas()

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const zoom = this.engine.getZoom()
    const pan = this.engine.getPan()

    const screenX = x * zoom + pan.x
    const screenY = y * zoom + pan.y
    const screenWidth = width * zoom
    const screenHeight = height * zoom

    ctx.strokeStyle = '#6c5ce7'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 5])

    if (shape === 'ellipse') {
      ctx.beginPath()
      ctx.ellipse(
        screenX + screenWidth / 2,
        screenY + screenHeight / 2,
        screenWidth / 2,
        screenHeight / 2,
        0,
        0,
        Math.PI * 2
      )
      ctx.stroke()
    } else {
      ctx.strokeRect(screenX, screenY, screenWidth, screenHeight)
    }

    ctx.setLineDash([])
  }

  renderPreview(event: ToolEvent): void {
    if (this.selection) {
      this.renderSelectionPreview()
    }
  }
}
