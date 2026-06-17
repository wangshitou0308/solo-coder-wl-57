export interface RGBA {
  r: number
  g: number
  b: number
  a: number
}

export interface HSLA {
  h: number
  s: number
  l: number
  a: number
}

export interface Pixel {
  x: number
  y: number
  color: RGBA
}

export type ToolType = 'pencil' | 'eraser' | 'fill' | 'eyedropper' | 'marquee'

export type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quadrant'

export type BrushShape = 'square' | 'circle' | 'custom'

export interface Brush {
  size: number
  shape: BrushShape
  jitter: number
  pattern?: number[][]
}

export interface Layer {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number
  blendMode: GlobalCompositeOperation
  pixels: ImageData | null
}

export interface Frame {
  id: string
  duration: number
  layers: Layer[]
  thumbnail?: string
}

export interface OnionSkinConfig {
  enabled: boolean
  prevFrames: number
  nextFrames: number
  opacity: number
  colorTint: boolean
}

export interface Palette {
  id: string
  name: string
  type: 'nes' | 'gameboy' | 'pico8' | 'cga' | 'custom'
  colors: string[]
  isBuiltIn: boolean
}

export interface Project {
  id: string
  name: string
  width: number
  height: number
  frames: Frame[]
  thumbnail?: string
  createdAt: number
  updatedAt: number
  activePaletteId: string
  palettes: Palette[]
}

export interface ProjectConfig {
  name: string
  width: number
  height: number
  paletteId?: string
}

export type DiffPatch = {
  x: number
  y: number
  width: number
  height: number
  data: Uint8ClampedArray
}

export interface HistoryAction {
  type: 'pixel' | 'fill' | 'layer' | 'frame'
  layerId: string
  frameId: string
  previousData: DiffPatch
  newData: DiffPatch
}

export interface CanvasState {
  width: number
  height: number
  zoom: number
  panX: number
  panY: number
  showGrid: boolean
  currentTool: ToolType
  currentColor: RGBA
  brush: Brush
  symmetryMode: SymmetryMode
  symmetryCenterX: number
  symmetryCenterY: number
}

export type ExportFormat = 'png' | 'gif' | 'apng' | 'spritesheet'

export interface ExportConfig {
  format: ExportFormat
  scale: number
  transparent: boolean
  paletteAlgorithm?: 'mediancut' | 'octree'
  colors?: number
  fps?: number
  rows?: number
  cols?: number
  spacing?: number
  frameRange?: [number, number]
}

export type LayerChange = {
  type: 'opacity' | 'blendMode' | 'visible' | 'locked' | 'name'
  layerId: string
  value: unknown
}

export interface Selection {
  x: number
  y: number
  width: number
  height: number
  shape: 'rectangle' | 'ellipse'
}

export interface Point {
  x: number
  y: number
}
