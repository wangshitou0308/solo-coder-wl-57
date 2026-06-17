import React from 'react'
import {
  Pencil,
  Eraser,
  PaintBucket,
  Droplets,
  Square,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid3X3,
  FlipHorizontal,
  FlipVertical,
  Grid2X2,
  CircleSlash,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Download,
  Save
} from 'lucide-react'
import type { ToolType, SymmetryMode, BrushShape } from '@/types'
import { formatShortcut } from '@/hooks/useKeyboard'

interface ToolbarProps {
  currentTool: ToolType
  onToolChange: (tool: ToolType) => void
  symmetryMode: SymmetryMode
  onSymmetryChange: (mode: SymmetryMode) => void
  brushSize: number
  onBrushSizeChange: (size: number) => void
  brushShape: BrushShape
  onBrushShapeChange: (shape: BrushShape) => void
  brushJitter: number
  onBrushJitterChange: (jitter: number) => void
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onResetView: () => void
  showGrid: boolean
  onToggleGrid: () => void
  canUndo: boolean
  onUndo: () => void
  canRedo: boolean
  onRedo: () => void
  isPlaying: boolean
  onPlayPause: () => void
  onStepForward: () => void
  onStepBackward: () => void
  onSave: () => void
  onExport: () => void
}

const tools: Array<{ type: ToolType; icon: React.ReactNode; label: string; shortcut: string }> = [
  { type: 'pencil', icon: <Pencil size={18} />, label: '铅笔', shortcut: formatShortcut('B') },
  { type: 'eraser', icon: <Eraser size={18} />, label: '橡皮擦', shortcut: formatShortcut('E') },
  { type: 'fill', icon: <PaintBucket size={18} />, label: '油漆桶', shortcut: formatShortcut('G') },
  { type: 'eyedropper', icon: <Droplets size={18} />, label: '取色器', shortcut: formatShortcut('I') },
  { type: 'marquee', icon: <Square size={18} />, label: '选框', shortcut: formatShortcut('M') }
]

const symmetryModes: Array<{ mode: SymmetryMode; icon: React.ReactNode; label: string; shortcut: string }> = [
  { mode: 'none', icon: <CircleSlash size={18} />, label: '无对称', shortcut: formatShortcut('N') },
  { mode: 'horizontal', icon: <FlipHorizontal size={18} />, label: '水平对称', shortcut: formatShortcut('H') },
  { mode: 'vertical', icon: <FlipVertical size={18} />, label: '垂直对称', shortcut: formatShortcut('V') },
  { mode: 'quadrant', icon: <Grid2X2 size={18} />, label: '四象限', shortcut: formatShortcut('Q') }
]

export const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  onToolChange,
  symmetryMode,
  onSymmetryChange,
  brushSize,
  onBrushSizeChange,
  brushShape,
  onBrushShapeChange,
  brushJitter,
  onBrushJitterChange,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetView,
  showGrid,
  onToggleGrid,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
  isPlaying,
  onPlayPause,
  onStepForward,
  onStepBackward,
  onSave,
  onExport
}) => {
  return (
    <div className="flex items-center gap-1 px-3 py-2 bg-[#1a1d24] border-b border-[#2a2d34] text-white">
      <div className="flex items-center gap-1 pr-3 border-r border-[#2a2d34]">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-2 rounded hover:bg-[#2a2d34] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title={`撤销 (${formatShortcut('Z', true)})`}
        >
          <Undo2 size={18} />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-2 rounded hover:bg-[#2a2d34] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title={`重做 (${formatShortcut('Y', true)})`}
        >
          <Redo2 size={18} />
        </button>
      </div>

      <div className="flex items-center gap-1 px-3 border-r border-[#2a2d34]">
        {tools.map(({ type, icon, label, shortcut }) => (
          <button
            key={type}
            onClick={() => onToolChange(type)}
            className={`p-2 rounded transition-colors ${
              currentTool === type
                ? 'bg-[#6c5ce7] text-white'
                : 'hover:bg-[#2a2d34]'
            }`}
            title={`${label} (${shortcut})`}
          >
            {icon}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 px-3 border-r border-[#2a2d34]">
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400">大小:</span>
          <input
            type="range"
            min="1"
            max="32"
            value={brushSize}
            onChange={(e) => onBrushSizeChange(Number(e.target.value))}
            className="w-20 accent-[#6c5ce7]"
          />
          <span className="text-xs w-6 text-center">{brushSize}</span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400">形状:</span>
          <button
            onClick={() => onBrushShapeChange('square')}
            className={`p-1.5 rounded transition-colors ${
              brushShape === 'square' ? 'bg-[#6c5ce7]' : 'hover:bg-[#2a2d34]'
            }`}
            title="方形笔刷"
          >
            <Square size={14} />
          </button>
          <button
            onClick={() => onBrushShapeChange('circle')}
            className={`p-1.5 rounded transition-colors ${
              brushShape === 'circle' ? 'bg-[#6c5ce7]' : 'hover:bg-[#2a2d34]'
            }`}
            title="圆形笔刷"
          >
            <div className="w-3.5 h-3.5 rounded-full border-2 border-current" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-400">抖动:</span>
          <input
            type="range"
            min="0"
            max="10"
            value={brushJitter}
            onChange={(e) => onBrushJitterChange(Number(e.target.value))}
            className="w-16 accent-[#6c5ce7]"
          />
          <span className="text-xs w-4 text-center">{brushJitter}</span>
        </div>
      </div>

      <div className="flex items-center gap-1 px-3 border-r border-[#2a2d34]">
        {symmetryModes.map(({ mode, icon, label, shortcut }) => (
          <button
            key={mode}
            onClick={() => onSymmetryChange(mode)}
            className={`p-2 rounded transition-colors ${
              symmetryMode === mode
                ? 'bg-[#6c5ce7] text-white'
                : 'hover:bg-[#2a2d34]'
            }`}
            title={`${label} (${shortcut})`}
          >
            {icon}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 px-3 border-r border-[#2a2d34]">
        <button
          onClick={onZoomOut}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`缩小 (${formatShortcut('[')})`}
        >
          <ZoomOut size={18} />
        </button>
        <span className="text-xs w-12 text-center">{Math.round(zoom * 100 / 16)}%</span>
        <button
          onClick={onZoomIn}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`放大 (${formatShortcut(']')})`}
        >
          <ZoomIn size={18} />
        </button>
        <button
          onClick={onResetView}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`重置视图 (${formatShortcut('0')})`}
        >
          <Maximize2 size={18} />
        </button>
        <button
          onClick={onToggleGrid}
          className={`p-2 rounded transition-colors ${
            showGrid ? 'bg-[#6c5ce7] text-white' : 'hover:bg-[#2a2d34]'
          }`}
          title={`切换网格 (${formatShortcut('R')})`}
        >
          <Grid3X3 size={18} />
        </button>
      </div>

      <div className="flex items-center gap-1 px-3 border-r border-[#2a2d34]">
        <button
          onClick={onStepBackward}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`上一帧 (${formatShortcut(',')})`}
        >
          <SkipBack size={18} />
        </button>
        <button
          onClick={onPlayPause}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`播放/暂停 (${formatShortcut('Space')})`}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          onClick={onStepForward}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`下一帧 (${formatShortcut('.')})`}
        >
          <SkipForward size={18} />
        </button>
      </div>

      <div className="flex items-center gap-1 px-3">
        <button
          onClick={onSave}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title={`保存 (${formatShortcut('S', true)})`}
        >
          <Save size={18} />
        </button>
        <button
          onClick={onExport}
          className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
          title="导出"
        >
          <Download size={18} />
        </button>
      </div>
    </div>
  )
}
