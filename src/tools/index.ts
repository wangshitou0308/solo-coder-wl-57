import { BaseTool, type ToolEvent } from './BaseTool'
import { PencilTool } from './PencilTool'
import { EraserTool } from './EraserTool'
import { FillTool } from './FillTool'
import { EyedropperTool, type EyedropperCallback } from './EyedropperTool'
import { MarqueeTool, type MarqueeCallback } from './MarqueeTool'
import type { ToolType } from '@/types'

export class ToolManager {
  private tools: Map<ToolType, BaseTool> = new Map()
  private currentToolType: ToolType = 'pencil'
  private activeTool: BaseTool | null = null

  constructor() {
    this.tools.set('pencil', new PencilTool())
    this.tools.set('eraser', new EraserTool())
    this.tools.set('fill', new FillTool())
    this.tools.set('eyedropper', new EyedropperTool())
    this.tools.set('marquee', new MarqueeTool())

    this.activeTool = this.tools.get('pencil') || null
  }

  setEngine(engine: any): void {
    this.tools.forEach((tool) => {
      tool.setEngine(engine)
    })
  }

  setUndoManager(undoManager: any): void {
    this.tools.forEach((tool) => {
      tool.setUndoManager(undoManager)
    })
  }

  setContext(layerId: string, frameId: string): void {
    this.tools.forEach((tool) => {
      tool.setContext(layerId, frameId)
    })
  }

  setBrush(brush: any): void {
    this.tools.forEach((tool) => {
      tool.setBrush(brush)
    })
  }

  setColor(color: any): void {
    this.tools.forEach((tool) => {
      tool.setColor(color)
    })
  }

  setSymmetry(mode: any, centerX: number, centerY: number): void {
    this.tools.forEach((tool) => {
      tool.setSymmetry(mode, centerX, centerY)
    })
  }

  setCurrentTool(type: ToolType): void {
    if (this.activeTool) {
      this.activeTool.clearPreview()
    }
    this.currentToolType = type
    this.activeTool = this.tools.get(type) || null
  }

  getCurrentTool(): BaseTool | null {
    return this.activeTool
  }

  getCurrentToolType(): ToolType {
    return this.currentToolType
  }

  getTool(type: ToolType): BaseTool | undefined {
    return this.tools.get(type)
  }

  handlePointerDown(event: ToolEvent): void {
    this.activeTool?.handlePointerDown(event)
  }

  handlePointerMove(event: ToolEvent): void {
    this.activeTool?.handlePointerMove(event)
  }

  handlePointerUp(event: ToolEvent): void {
    this.activeTool?.handlePointerUp(event)
  }

  handlePointerLeave(event: ToolEvent): void {
    this.activeTool?.handlePointerLeave(event)
  }

  destroy(): void {
    this.tools.forEach((tool) => {
      tool.destroy()
    })
    this.tools.clear()
    this.activeTool = null
  }
}

export {
  BaseTool,
  PencilTool,
  EraserTool,
  FillTool,
  EyedropperTool,
  MarqueeTool
}

export type { ToolEvent, EyedropperCallback, MarqueeCallback }
