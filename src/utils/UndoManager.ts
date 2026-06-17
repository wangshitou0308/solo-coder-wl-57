import type { HistoryAction, DiffPatch } from '@/types'
import { copyImageData, createEmptyImageData } from './color'

export class UndoManager {
  private undoStack: HistoryAction[] = []
  private redoStack: HistoryAction[] = []
  private maxHistory: number = 50
  private currentAction: HistoryAction | null = null

  constructor(maxHistory: number = 50) {
    this.maxHistory = maxHistory
  }

  beginAction(
    type: HistoryAction['type'],
    layerId: string,
    frameId: string,
    initialData: DiffPatch
  ): void {
    this.currentAction = {
      type,
      layerId,
      frameId,
      previousData: initialData,
      newData: this.cloneDiffPatch(initialData)
    }
  }

  updateActionData(newData: DiffPatch): void {
    if (this.currentAction) {
      this.currentAction.newData = newData
    }
  }

  commitAction(): void {
    if (this.currentAction) {
      this.undoStack.push(this.currentAction)
      if (this.undoStack.length > this.maxHistory) {
        this.undoStack.shift()
      }
      this.redoStack = []
      this.currentAction = null
    }
  }

  cancelAction(): void {
    this.currentAction = null
  }

  push(action: HistoryAction): void {
    this.undoStack.push(action)
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift()
    }
    this.redoStack = []
  }

  undo(): HistoryAction | null {
    const action = this.undoStack.pop()
    if (action) {
      this.redoStack.push(action)
      return action
    }
    return null
  }

  redo(): HistoryAction | null {
    const action = this.redoStack.pop()
    if (action) {
      this.undoStack.push(action)
      return action
    }
    return null
  }

  canUndo(): boolean {
    return this.undoStack.length > 0 || this.currentAction !== null
  }

  canRedo(): boolean {
    return this.redoStack.length > 0
  }

  clear(): void {
    this.undoStack = []
    this.redoStack = []
    this.currentAction = null
  }

  getUndoStackSize(): number {
    return this.undoStack.length
  }

  getRedoStackSize(): number {
    return this.redoStack.length
  }

  setMaxHistory(max: number): void {
    this.maxHistory = max
    while (this.undoStack.length > max) {
      this.undoStack.shift()
    }
  }

  private cloneDiffPatch(patch: DiffPatch): DiffPatch {
    return {
      x: patch.x,
      y: patch.y,
      width: patch.width,
      height: patch.height,
      data: new Uint8ClampedArray(patch.data)
    }
  }
}

export function createDiffPatchFromRegion(
  imageData: ImageData,
  x: number,
  y: number,
  width: number,
  height: number
): DiffPatch {
  const clampedX = Math.max(0, x)
  const clampedY = Math.max(0, y)
  const clampedWidth = Math.min(width, imageData.width - clampedX)
  const clampedHeight = Math.min(height, imageData.height - clampedY)

  const data = new Uint8ClampedArray(clampedWidth * clampedHeight * 4)

  for (let dy = 0; dy < clampedHeight; dy++) {
    for (let dx = 0; dx < clampedWidth; dx++) {
      const srcIdx = ((clampedY + dy) * imageData.width + (clampedX + dx)) * 4
      const dstIdx = (dy * clampedWidth + dx) * 4
      data[dstIdx] = imageData.data[srcIdx]
      data[dstIdx + 1] = imageData.data[srcIdx + 1]
      data[dstIdx + 2] = imageData.data[srcIdx + 2]
      data[dstIdx + 3] = imageData.data[srcIdx + 3]
    }
  }

  return {
    x: clampedX,
    y: clampedY,
    width: clampedWidth,
    height: clampedHeight,
    data
  }
}

export function createFullDiffPatch(imageData: ImageData): DiffPatch {
  return {
    x: 0,
    y: 0,
    width: imageData.width,
    height: imageData.height,
    data: new Uint8ClampedArray(imageData.data)
  }
}

export function applyDiffPatch(
  target: ImageData,
  patch: DiffPatch
): void {
  for (let dy = 0; dy < patch.height; dy++) {
    for (let dx = 0; dx < patch.width; dx++) {
      const targetX = patch.x + dx
      const targetY = patch.y + dy

      if (targetX < 0 || targetX >= target.width || targetY < 0 || targetY >= target.height) {
        continue
      }

      const targetIdx = (targetY * target.width + targetX) * 4
      const patchIdx = (dy * patch.width + dx) * 4

      target.data[targetIdx] = patch.data[patchIdx]
      target.data[targetIdx + 1] = patch.data[patchIdx + 1]
      target.data[targetIdx + 2] = patch.data[patchIdx + 2]
      target.data[targetIdx + 3] = patch.data[patchIdx + 3]
    }
  }
}

export function mergeDiffPatches(patches: DiffPatch[]): DiffPatch {
  if (patches.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0, data: new Uint8ClampedArray() }
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const patch of patches) {
    minX = Math.min(minX, patch.x)
    minY = Math.min(minY, patch.y)
    maxX = Math.max(maxX, patch.x + patch.width)
    maxY = Math.max(maxY, patch.y + patch.height)
  }

  const width = maxX - minX
  const height = maxY - minY
  const merged = createEmptyImageData(width, height)

  for (const patch of patches) {
    const offsetX = patch.x - minX
    const offsetY = patch.y - minY

    for (let dy = 0; dy < patch.height; dy++) {
      for (let dx = 0; dx < patch.width; dx++) {
        const targetX = offsetX + dx
        const targetY = offsetY + dy
        const targetIdx = (targetY * width + targetX) * 4
        const patchIdx = (dy * patch.width + dx) * 4

        if (patch.data[patchIdx + 3] > 0) {
          merged.data[targetIdx] = patch.data[patchIdx]
          merged.data[targetIdx + 1] = patch.data[patchIdx + 1]
          merged.data[targetIdx + 2] = patch.data[patchIdx + 2]
          merged.data[targetIdx + 3] = patch.data[patchIdx + 3]
        }
      }
    }
  }

  return {
    x: minX,
    y: minY,
    width,
    height,
    data: new Uint8ClampedArray(merged.data)
  }
}

export function compressDiffPatchRLE(patch: DiffPatch): Uint8Array {
  const result: number[] = []
  let count = 1
  let current = patch.data[0]

  for (let i = 1; i < patch.data.length; i++) {
    if (patch.data[i] === current && count < 255) {
      count++
    } else {
      result.push(count, current)
      count = 1
      current = patch.data[i]
    }
  }
  result.push(count, current)

  return new Uint8Array(result)
}

export function decompressDiffPatchRLE(
  compressed: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number
): DiffPatch {
  const data = new Uint8ClampedArray(width * height * 4)
  let idx = 0

  for (let i = 0; i < compressed.length; i += 2) {
    const count = compressed[i]
    const value = compressed[i + 1]
    for (let j = 0; j < count; j++) {
      data[idx++] = value
    }
  }

  return { x, y, width, height, data }
}
