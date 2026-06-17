import { create } from 'zustand'
import type { CanvasState, ToolType, SymmetryMode, Brush, RGBA, Selection } from '@/types'

interface CanvasStore extends CanvasState {
  setZoom: (zoom: number) => void
  setPan: (x: number, y: number) => void
  setShowGrid: (show: boolean) => void
  setCurrentTool: (tool: ToolType) => void
  setCurrentColor: (color: RGBA) => void
  setBrush: (brush: Partial<Brush>) => void
  setSymmetryMode: (mode: SymmetryMode) => void
  setSymmetryCenter: (x: number, y: number) => void
  setCanvasSize: (width: number, height: number) => void
  resetView: () => void
  selection: Selection | null
  setSelection: (selection: Selection | null) => void
  historyColors: RGBA[]
  addHistoryColor: (color: RGBA) => void
}

export const useCanvasStore = create<CanvasStore>((set, get) => ({
  width: 32,
  height: 32,
  zoom: 16,
  panX: 0,
  panY: 0,
  showGrid: true,
  currentTool: 'pencil',
  currentColor: { r: 0, g: 0, b: 0, a: 1 },
  brush: {
    size: 1,
    shape: 'square',
    jitter: 0
  },
  symmetryMode: 'none',
  symmetryCenterX: 16,
  symmetryCenterY: 16,
  selection: null,
  historyColors: [],

  setZoom: (zoom) => set({ zoom: Math.max(1, Math.min(64, zoom)) }),

  setPan: (x, y) => set({ panX: x, panY: y }),

  setShowGrid: (show) => set({ showGrid: show }),

  setCurrentTool: (tool) => set({ currentTool: tool }),

  setCurrentColor: (color) => {
    set({ currentColor: color })
    get().addHistoryColor(color)
  },

  setBrush: (partial) =>
    set((state) => ({
      brush: { ...state.brush, ...partial }
    })),

  setSymmetryMode: (mode) => set({ symmetryMode: mode }),

  setSymmetryCenter: (x, y) => set({ symmetryCenterX: x, symmetryCenterY: y }),

  setCanvasSize: (width, height) =>
    set({
      width,
      height,
      symmetryCenterX: Math.floor(width / 2),
      symmetryCenterY: Math.floor(height / 2)
    }),

  resetView: () =>
    set((state) => ({
      zoom: Math.floor(Math.min(800 / state.width, 600 / state.height)),
      panX: 0,
      panY: 0
    })),

  setSelection: (selection) => set({ selection }),

  addHistoryColor: (color) => {
    const exists = get().historyColors.some(
      (c) => c.r === color.r && c.g === color.g && c.b === color.b && c.a === color.a
    )
    if (!exists) {
      set((state) => ({
        historyColors: [color, ...state.historyColors].slice(0, 20)
      }))
    }
  }
}))
