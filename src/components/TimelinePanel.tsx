import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import {
  Plus,
  Copy,
  Trash2,
  GripVertical,
  ArrowLeftRight,
  Layers,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronDown,
  ChevronUp,
  Check,
  X
} from 'lucide-react'
import { useAnimationStore } from '@/store/useAnimationStore'
import { useProjectStore } from '@/store/useProjectStore'
import type { Frame } from '@/types'

export const TimelinePanel: React.FC = () => {
  const {
    currentFrameIndex,
    isPlaying,
    fps,
    onionSkin,
    setCurrentFrame,
    setFps,
    togglePlaying,
    setOnionSkin,
    addFrame,
    deleteFrame,
    duplicateFrame,
    reorderFrame,
    setFrameDuration,
    batchSetDuration,
    reverseFrames,
    copyFrameRange,
    stepFrame,
    updateFrameThumbnail
  } = useAnimationStore()

  const currentProject = useProjectStore((state) => state.currentProject)
  const frames = useMemo(() => currentProject?.frames || [], [currentProject])

  const [selectedFrames, setSelectedFrames] = useState<Set<number>>(new Set())
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [showOnionSkin, setShowOnionSkin] = useState(false)
  const [showBatchActions, setShowBatchActions] = useState(false)
  const [batchDuration, setBatchDuration] = useState(100)
  const [rangeStart, setRangeStart] = useState<number | null>(null)
  const [copyTargetIndex, setCopyTargetIndex] = useState<number | null>(null)
  const [editingDuration, setEditingDuration] = useState<number | null>(null)
  const [durationInput, setDurationInput] = useState('')

  const frameListRef = useRef<HTMLDivElement>(null)

  const handleFrameClick = useCallback((index: number, event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey) {
      setSelectedFrames((prev) => {
        const next = new Set(prev)
        if (next.has(index)) {
          next.delete(index)
        } else {
          next.add(index)
        }
        return next
      })
    } else if (event.shiftKey && rangeStart !== null) {
      const start = Math.min(rangeStart, index)
      const end = Math.max(rangeStart, index)
      const newSelected = new Set<number>()
      for (let i = start; i <= end; i++) {
        newSelected.add(i)
      }
      setSelectedFrames(newSelected)
    } else {
      setRangeStart(index)
      setSelectedFrames(new Set([index]))
      setCurrentFrame(index)
    }
  }, [rangeStart, setCurrentFrame])

  const handleDragStart = useCallback((index: number, event: React.DragEvent) => {
    setDragIndex(index)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', index.toString())
  }, [])

  const handleDragOver = useCallback((index: number, event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (index !== dragIndex) {
      setDropIndex(index)
    }
  }, [dragIndex])

  const handleDragLeave = useCallback(() => {
    setDropIndex(null)
  }, [])

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    if (dragIndex !== null && dropIndex !== null && dragIndex !== dropIndex) {
      reorderFrame(dragIndex, dropIndex)
      setSelectedFrames(new Set([dropIndex]))
      setCurrentFrame(dropIndex)
    }
    setDragIndex(null)
    setDropIndex(null)
  }, [dragIndex, dropIndex, reorderFrame, setCurrentFrame])

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDropIndex(null)
  }, [])

  const handleAddFrame = useCallback(() => {
    addFrame(currentFrameIndex)
  }, [addFrame, currentFrameIndex])

  const handleDuplicateFrame = useCallback((index: number) => {
    duplicateFrame(index)
  }, [duplicateFrame])

  const handleDeleteFrame = useCallback((index: number) => {
    if (frames.length <= 1) return
    deleteFrame(index)
    setSelectedFrames((prev) => {
      const next = new Set(prev)
      next.delete(index)
      return next
    })
  }, [deleteFrame, frames.length])

  const handleDeleteSelected = useCallback(() => {
    if (selectedFrames.size === 0 || frames.length <= selectedFrames.size) return
    const sorted = Array.from(selectedFrames).sort((a, b) => b - a)
    sorted.forEach((index) => deleteFrame(index))
    setSelectedFrames(new Set())
  }, [selectedFrames, deleteFrame, frames.length])

  const handleDurationClick = useCallback((index: number, duration: number, event: React.MouseEvent) => {
    event.stopPropagation()
    setEditingDuration(index)
    setDurationInput(duration.toString())
  }, [])

  const handleDurationChange = useCallback((index: number) => {
    const duration = parseInt(durationInput, 10)
    if (!isNaN(duration) && duration >= 10) {
      setFrameDuration(index, duration)
    }
    setEditingDuration(null)
  }, [durationInput, setFrameDuration])

  const handleDurationKeyDown = useCallback((index: number, event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleDurationChange(index)
    } else if (event.key === 'Escape') {
      setEditingDuration(null)
    }
  }, [handleDurationChange])

  const handleBatchSetDuration = useCallback(() => {
    if (selectedFrames.size === 0) return
    const sorted = Array.from(selectedFrames).sort((a, b) => a - b)
    batchSetDuration(sorted[0], sorted[sorted.length - 1], batchDuration)
  }, [selectedFrames, batchDuration, batchSetDuration])

  const handleReverseFrames = useCallback(() => {
    if (selectedFrames.size < 2) return
    const sorted = Array.from(selectedFrames).sort((a, b) => a - b)
    reverseFrames(sorted[0], sorted[sorted.length - 1])
  }, [selectedFrames, reverseFrames])

  const handleCopyFrameRange = useCallback((targetIndex: number) => {
    if (selectedFrames.size === 0) return
    const sorted = Array.from(selectedFrames).sort((a, b) => a - b)
    copyFrameRange(sorted[0], sorted[sorted.length - 1], targetIndex)
    setCopyTargetIndex(null)
    setSelectedFrames(new Set())
  }, [selectedFrames, copyFrameRange])

  const handleSelectAll = useCallback(() => {
    if (selectedFrames.size === frames.length) {
      setSelectedFrames(new Set())
    } else {
      const all = new Set<number>()
      for (let i = 0; i < frames.length; i++) {
        all.add(i)
      }
      setSelectedFrames(all)
    }
  }, [selectedFrames.size, frames.length])

  const getSelectedRange = useCallback(() => {
    if (selectedFrames.size === 0) return null
    const sorted = Array.from(selectedFrames).sort((a, b) => a - b)
    return { start: sorted[0], end: sorted[sorted.length - 1] }
  }, [selectedFrames])

  useEffect(() => {
    if (currentProject) {
      frames.forEach((frame, index) => {
        if (!frame.thumbnail) {
          updateFrameThumbnail(index)
        }
      })
    }
  }, [currentProject, frames, updateFrameThumbnail])

  const renderFrame = (frame: Frame, index: number) => {
    const isCurrent = index === currentFrameIndex
    const isSelected = selectedFrames.has(index)
    const isDragging = index === dragIndex
    const isDropTarget = index === dropIndex

    return (
      <div
        key={frame.id}
        draggable
        onDragStart={(e) => handleDragStart(index, e)}
        onDragOver={(e) => handleDragOver(index, e)}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onDragEnd={handleDragEnd}
        onClick={(e) => handleFrameClick(index, e)}
        className={`
          relative flex-shrink-0 w-24 cursor-pointer select-none transition-all duration-150
          ${isDragging ? 'opacity-50 scale-95' : ''}
          ${isDropTarget ? 'border-l-4 border-[#6c5ce7]' : ''}
        `}
      >
        <div
          className={`
            group relative p-2 rounded-lg border-2 transition-all duration-150
            ${isCurrent
              ? 'border-[#6c5ce7] bg-[#2a2d34] shadow-lg shadow-[#6c5ce7]/20'
              : isSelected
                ? 'border-[#6c5ce7]/50 bg-[#252830]'
                : 'border-[#2a2d34] bg-[#1e2028] hover:border-[#3a3d44] hover:bg-[#252830]'
            }
          `}
        >
          <div className="absolute top-1 left-1 flex items-center gap-1">
            <GripVertical size={12} className="text-gray-500 cursor-grab active:cursor-grabbing" />
            <span className={`text-xs font-mono ${isCurrent ? 'text-[#6c5ce7]' : 'text-gray-400'}`}>
              {index + 1}
            </span>
          </div>

          {isSelected && (
            <div className="absolute top-1 right-1 w-4 h-4 bg-[#6c5ce7] rounded flex items-center justify-center">
              <Check size={10} className="text-white" />
            </div>
          )}

          {!isSelected && frames.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); handleDeleteFrame(index) }}
              className="absolute top-1 right-1 w-4 h-4 bg-[#2a2d34] rounded flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-opacity"
              title="删除帧"
            >
              <X size={10} className="text-gray-400 hover:text-white" />
            </button>
          )}

          <div className="mt-5 mb-2 aspect-square rounded overflow-hidden bg-[#0f1115] flex items-center justify-center">
            {frame.thumbnail ? (
              <img
                src={frame.thumbnail}
                alt={`Frame ${index + 1}`}
                className="w-full h-full object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            ) : (
              <div className="text-gray-600 text-xs">无缩略图</div>
            )}
          </div>

          {editingDuration === index ? (
            <input
              type="number"
              value={durationInput}
              onChange={(e) => setDurationInput(e.target.value)}
              onBlur={() => handleDurationChange(index)}
              onKeyDown={(e) => handleDurationKeyDown(index, e)}
              onClick={(e) => e.stopPropagation()}
              className="w-full px-1 py-0.5 text-xs text-center bg-[#0f1115] border border-[#6c5ce7] rounded text-white focus:outline-none"
              autoFocus
              min="10"
            />
          ) : (
            <div
              onClick={(e) => handleDurationClick(index, frame.duration, e)}
              className="text-xs text-center text-gray-300 hover:text-[#6c5ce7] cursor-pointer"
              title="点击修改时长"
            >
              {frame.duration}ms
            </div>
          )}

          {isCurrent && (
            <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-[#6c5ce7]" />
          )}
        </div>

        {copyTargetIndex === index && (
          <div className="absolute -top-8 left-0 right-0 flex justify-center gap-1 z-10">
            <button
              onClick={(e) => { e.stopPropagation(); handleCopyFrameRange(index) }}
              className="p-1.5 bg-[#6c5ce7] rounded text-white hover:bg-[#5a4fd6] transition-colors"
              title="粘贴到此处"
            >
              <Check size={14} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setCopyTargetIndex(null) }}
              className="p-1.5 bg-[#2a2d34] rounded text-white hover:bg-[#3a3d44] transition-colors"
              title="取消"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-[#1a1d24] border-t border-[#2a2d34] text-white">
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#2a2d34]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            <Layers size={16} className="text-[#6c5ce7]" />
            <span className="text-sm font-medium">时间轴</span>
            <span className="text-xs text-gray-400">({frames.length} 帧)</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400">FPS:</span>
            <input
              type="number"
              value={fps}
              onChange={(e) => setFps(Number(e.target.value))}
              className="w-14 px-2 py-1 text-xs bg-[#0f1115] border border-[#2a2d34] rounded text-white focus:outline-none focus:border-[#6c5ce7]"
              min="1"
              max="60"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => stepFrame(-1)}
              className="p-1.5 rounded hover:bg-[#2a2d34] transition-colors"
              title="上一帧"
            >
              <SkipBack size={14} />
            </button>
            <button
              onClick={togglePlaying}
              className={`p-1.5 rounded transition-colors ${
                isPlaying ? 'bg-[#6c5ce7]' : 'hover:bg-[#2a2d34]'
              }`}
              title={isPlaying ? '暂停' : '播放'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              onClick={() => stepFrame(1)}
              className="p-1.5 rounded hover:bg-[#2a2d34] transition-colors"
              title="下一帧"
            >
              <SkipForward size={14} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleAddFrame}
            className="p-1.5 rounded hover:bg-[#2a2d34] transition-colors"
            title="添加帧"
          >
            <Plus size={16} />
          </button>
          <button
            onClick={() => selectedFrames.size > 0 && handleDuplicateFrame(Array.from(selectedFrames).sort((a, b) => b - a)[0])}
            disabled={selectedFrames.size === 0}
            className="p-1.5 rounded hover:bg-[#2a2d34] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="复制选中帧"
          >
            <Copy size={16} />
          </button>
          <button
            onClick={handleDeleteSelected}
            disabled={selectedFrames.size === 0 || frames.length <= 1}
            className="p-1.5 rounded hover:bg-[#2a2d34] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="删除选中帧"
          >
            <Trash2 size={16} />
          </button>

          <div className="w-px h-5 bg-[#2a2d34] mx-1" />

          <button
            onClick={handleSelectAll}
            className={`px-2 py-1 text-xs rounded transition-colors ${
              selectedFrames.size === frames.length
                ? 'bg-[#6c5ce7] text-white'
                : 'hover:bg-[#2a2d34] text-gray-300'
            }`}
            title="全选/取消全选"
          >
            {selectedFrames.size === frames.length ? '取消全选' : '全选'}
          </button>

          <button
            onClick={() => setShowBatchActions(!showBatchActions)}
            className="flex items-center gap-1 p-1.5 rounded hover:bg-[#2a2d34] transition-colors"
            title="批量操作"
          >
            <span className="text-xs">批量</span>
            {showBatchActions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <button
            onClick={() => setShowOnionSkin(!showOnionSkin)}
            className={`p-1.5 rounded transition-colors ${
              onionSkin.enabled ? 'bg-[#6c5ce7]' : 'hover:bg-[#2a2d34]'
            }`}
            title="洋葱皮设置"
          >
            <div className="w-4 h-4 border-2 border-current rounded-sm opacity-50" />
          </button>
        </div>
      </div>

      {showBatchActions && (
        <div className="flex items-center gap-4 px-4 py-2 border-b border-[#2a2d34] bg-[#1e2028]">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">选中:</span>
            <span className="text-xs text-white">
              {(() => {
                const range = getSelectedRange()
                return range ? `${range.start + 1} - ${range.end + 1}` : '无'
              })()}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400">批量时长:</span>
            <input
              type="number"
              value={batchDuration}
              onChange={(e) => setBatchDuration(Number(e.target.value))}
              className="w-16 px-2 py-1 text-xs bg-[#0f1115] border border-[#2a2d34] rounded text-white focus:outline-none focus:border-[#6c5ce7]"
              min="10"
            />
            <span className="text-xs text-gray-400">ms</span>
            <button
              onClick={handleBatchSetDuration}
              disabled={selectedFrames.size === 0}
              className="px-2 py-1 text-xs bg-[#6c5ce7] rounded hover:bg-[#5a4fd6] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              应用
            </button>
          </div>

          <button
            onClick={handleReverseFrames}
            disabled={selectedFrames.size < 2}
            className="flex items-center gap-1 px-2 py-1 text-xs bg-[#2a2d34] rounded hover:bg-[#3a3d44] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowLeftRight size={12} />
            反向帧序
          </button>

          <button
            onClick={() => {
              if (selectedFrames.size > 0) {
                setCopyTargetIndex(frames.length)
              }
            }}
            disabled={selectedFrames.size === 0}
            className="flex items-center gap-1 px-2 py-1 text-xs bg-[#2a2d34] rounded hover:bg-[#3a3d44] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Copy size={12} />
            复制帧范围
          </button>

          {copyTargetIndex !== null && (
            <div className="flex items-center gap-1 text-xs text-[#6c5ce7]">
              点击帧列表中的位置以粘贴，或
              <button
                onClick={() => setCopyTargetIndex(null)}
                className="text-gray-400 hover:text-white"
              >
                取消
              </button>
            </div>
          )}
        </div>
      )}

      {showOnionSkin && (
        <div className="flex items-center gap-6 px-4 py-2 border-b border-[#2a2d34] bg-[#1e2028]">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">洋葱皮:</span>
            <button
              onClick={() => setOnionSkin({ enabled: !onionSkin.enabled })}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                onionSkin.enabled
                  ? 'bg-[#6c5ce7] text-white'
                  : 'bg-[#0f1115] text-gray-400'
              }`}
            >
              {onionSkin.enabled ? '开启' : '关闭'}
            </button>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400">前帧:</span>
            <input
              type="range"
              min="0"
              max="5"
              value={onionSkin.prevFrames}
              onChange={(e) => setOnionSkin({ prevFrames: Number(e.target.value) })}
              className="w-20 accent-[#6c5ce7]"
              disabled={!onionSkin.enabled}
            />
            <span className="text-xs w-4 text-center">{onionSkin.prevFrames}</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400">后帧:</span>
            <input
              type="range"
              min="0"
              max="5"
              value={onionSkin.nextFrames}
              onChange={(e) => setOnionSkin({ nextFrames: Number(e.target.value) })}
              className="w-20 accent-[#6c5ce7]"
              disabled={!onionSkin.enabled}
            />
            <span className="text-xs w-4 text-center">{onionSkin.nextFrames}</span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400">透明度:</span>
            <input
              type="range"
              min="10"
              max="90"
              value={Math.round(onionSkin.opacity * 100)}
              onChange={(e) => setOnionSkin({ opacity: Number(e.target.value) / 100 })}
              className="w-24 accent-[#6c5ce7]"
              disabled={!onionSkin.enabled}
            />
            <span className="text-xs w-8 text-center">{Math.round(onionSkin.opacity * 100)}%</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">颜色着色:</span>
            <button
              onClick={() => setOnionSkin({ colorTint: !onionSkin.colorTint })}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                onionSkin.colorTint
                  ? 'bg-[#6c5ce7] text-white'
                  : 'bg-[#0f1115] text-gray-400'
              }`}
              disabled={!onionSkin.enabled}
            >
              {onionSkin.colorTint ? '开启' : '关闭'}
            </button>
          </div>

          <button
            onClick={() => setShowOnionSkin(false)}
            className="ml-auto p-1 rounded hover:bg-[#2a2d34] transition-colors"
          >
            <X size={14} className="text-gray-400" />
          </button>
        </div>
      )}

      <div
        ref={frameListRef}
        className="flex-1 overflow-x-auto overflow-y-hidden"
        onClick={() => {
          if (copyTargetIndex !== null) {
            setCopyTargetIndex(null)
          }
        }}
      >
        <div className="flex items-end gap-2 p-4 min-w-max h-full">
          {frames.map((frame, index) => renderFrame(frame, index))}

          <button
            onClick={handleAddFrame}
            className="flex-shrink-0 w-24 h-32 border-2 border-dashed border-[#2a2d34] rounded-lg flex flex-col items-center justify-center gap-2 text-gray-500 hover:border-[#6c5ce7] hover:text-[#6c5ce7] transition-colors"
          >
            <Plus size={24} />
            <span className="text-xs">添加帧</span>
          </button>
        </div>
      </div>
    </div>
  )
}
