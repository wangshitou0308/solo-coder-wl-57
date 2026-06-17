import React, { useState, useCallback, useRef, useEffect } from 'react'
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Plus,
  Copy,
  Trash2,
  Merge,
  GripVertical,
  Layers
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useLayerStore } from '@/store/useLayerStore'
import type { Layer } from '@/types'

const blendModes: Array<{ value: GlobalCompositeOperation; label: string }> = [
  { value: 'source-over', label: '正常' },
  { value: 'multiply', label: '正片叠底' },
  { value: 'screen', label: '滤色' },
  { value: 'overlay', label: '叠加' },
  { value: 'darken', label: '变暗' },
  { value: 'lighten', label: '变亮' },
  { value: 'color-dodge', label: '颜色减淡' },
  { value: 'color-burn', label: '颜色加深' },
  { value: 'hard-light', label: '强光' },
  { value: 'soft-light', label: '柔光' },
  { value: 'difference', label: '差值' },
  { value: 'exclusion', label: '排除' }
]

interface SortableLayerItemProps {
  layer: Layer
  isActive: boolean
  applyToAllFrames: boolean
  onSelect: () => void
  onToggleVisible: () => void
  onToggleLocked: () => void
  onOpacityChange: (opacity: number) => void
  onBlendModeChange: (mode: GlobalCompositeOperation) => void
  onNameChange: (name: string) => void
  onDuplicate: () => void
  onDelete: () => void
  onMerge: () => void
}

const SortableLayerItem: React.FC<SortableLayerItemProps> = ({
  layer,
  isActive,
  applyToAllFrames,
  onSelect,
  onToggleVisible,
  onToggleLocked,
  onOpacityChange,
  onBlendModeChange,
  onNameChange,
  onDuplicate,
  onDelete,
  onMerge
}) => {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(layer.name)
  const inputRef = useRef<HTMLInputElement>(null)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: layer.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  }

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  useEffect(() => {
    setEditName(layer.name)
  }, [layer.name])

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    if (!layer.locked) {
      setIsEditing(true)
    }
  }, [layer.locked])

  const handleNameSubmit = useCallback(() => {
    const trimmedName = editName.trim()
    if (trimmedName && trimmedName !== layer.name) {
      onNameChange(trimmedName)
    } else {
      setEditName(layer.name)
    }
    setIsEditing(false)
  }, [editName, layer.name, onNameChange])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleNameSubmit()
    } else if (e.key === 'Escape') {
      setEditName(layer.name)
      setIsEditing(false)
    }
  }, [handleNameSubmit, layer.name])

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative mb-1 rounded transition-all ${
        isDragging ? 'opacity-50 z-50' : ''
      } ${isActive ? 'ring-1 ring-[#6c5ce7]' : ''}`}
    >
      <div
        className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${
          isActive ? 'bg-[#6c5ce7]/20' : 'bg-[#222530] hover:bg-[#2a2d37]'
        }`}
        onClick={onSelect}
      >
        <button
          {...attributes}
          {...listeners}
          className="p-0.5 text-gray-500 hover:text-white transition-colors cursor-grab active:cursor-grabbing"
          title="拖拽排序"
        >
          <GripVertical size={14} />
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation()
            onToggleVisible()
          }}
          className={`p-0.5 transition-colors ${
            layer.visible ? 'text-white hover:text-gray-300' : 'text-gray-600 hover:text-gray-400'
          }`}
          title={layer.visible ? '隐藏图层' : '显示图层'}
        >
          {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation()
            onToggleLocked()
          }}
          className={`p-0.5 transition-colors ${
            layer.locked ? 'text-yellow-500 hover:text-yellow-400' : 'text-gray-500 hover:text-gray-300'
          }`}
          title={layer.locked ? '解锁图层' : '锁定图层'}
        >
          {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleNameSubmit}
              onKeyDown={handleKeyDown}
              onClick={(e) => e.stopPropagation()}
              className="w-full px-1.5 py-0.5 text-sm bg-[#1a1d24] border border-[#6c5ce7] rounded text-white outline-none"
              disabled={layer.locked}
            />
          ) : (
            <span
              onDoubleClick={handleDoubleClick}
              className={`block text-sm truncate ${
                layer.locked ? 'text-gray-500 cursor-not-allowed' : 'text-white'
              }`}
              title={layer.locked ? '图层已锁定，无法编辑' : '双击重命名'}
            >
              {layer.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDuplicate()
            }}
            className="p-0.5 text-gray-400 hover:text-white transition-colors"
            title="复制图层"
          >
            <Copy size={12} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onMerge()
            }}
            className="p-0.5 text-gray-400 hover:text-white transition-colors"
            title="合并图层"
          >
            <Merge size={12} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
            className="p-0.5 text-gray-400 hover:text-red-400 transition-colors"
            title="删除图层"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {isActive && (
        <div className="mt-1 p-2 bg-[#1a1d24] rounded border border-[#2a2d37]">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-gray-400 w-12">不透明度</span>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(layer.opacity * 100)}
              onChange={(e) => onOpacityChange(Number(e.target.value) / 100)}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 accent-[#6c5ce7]"
            />
            <span className="text-xs text-white w-10 text-right">
              {Math.round(layer.opacity * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 w-12">混合模式</span>
            <select
              value={layer.blendMode}
              onChange={(e) => onBlendModeChange(e.target.value as GlobalCompositeOperation)}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 px-2 py-1 text-xs bg-[#222530] border border-[#2a2d37] rounded text-white outline-none focus:border-[#6c5ce7]"
            >
              {blendModes.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
          </div>

          {applyToAllFrames && (
            <div className="mt-2 text-xs text-[#6c5ce7] flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-[#6c5ce7] animate-pulse" />
              变更将应用到全部帧
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const LayerPanel: React.FC = () => {
  const [applyToAllFrames, setApplyToAllFrames] = useState(false)

  const {
    currentLayerId,
    getCurrentLayers,
    setCurrentLayer,
    addLayer,
    deleteLayer,
    duplicateLayer,
    reorderLayer,
    mergeLayers,
    setLayerOpacity,
    setLayerBlendMode,
    setLayerLocked,
    setLayerVisible,
    setLayerName,
    applyToAllFrames: applyChangeToAllFrames
  } = useLayerStore()

  const layers = getCurrentLayers()

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  )

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      const oldIndex = layers.findIndex((l) => l.id === active.id)
      const newIndex = layers.findIndex((l) => l.id === over.id)
      reorderLayer(oldIndex, newIndex)
    }
  }, [layers, reorderLayer])

  const handleLayerChange = useCallback(
    <K extends keyof Layer>(
      layerId: string,
      type: 'opacity' | 'blendMode' | 'visible' | 'locked' | 'name',
      value: Layer[K]
    ) => {
      if (applyToAllFrames) {
        applyChangeToAllFrames({ type, layerId, value })
      }

      switch (type) {
        case 'opacity':
          setLayerOpacity(layerId, value as number)
          break
        case 'blendMode':
          setLayerBlendMode(layerId, value as GlobalCompositeOperation)
          break
        case 'visible':
          setLayerVisible(layerId, value as boolean)
          break
        case 'locked':
          setLayerLocked(layerId, value as boolean)
          break
        case 'name':
          setLayerName(layerId, value as string)
          break
      }
    },
    [
      applyToAllFrames,
      applyChangeToAllFrames,
      setLayerOpacity,
      setLayerBlendMode,
      setLayerVisible,
      setLayerLocked,
      setLayerName
    ]
  )

  const handleMerge = useCallback(
    (layerId: string) => {
      const currentIndex = layers.findIndex((l) => l.id === layerId)
      const targetLayer = layers[currentIndex + 1]
      if (targetLayer) {
        mergeLayers(layerId, targetLayer.id)
      }
    },
    [layers, mergeLayers]
  )

  const displayLayers = arrayMove([...layers], 0, 0).reverse()

  return (
    <div className="w-72 bg-[#1a1d24] border-l border-[#2a2d34] text-white flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#2a2d34]">
        <div className="flex items-center gap-2">
          <Layers size={16} className="text-[#6c5ce7]" />
          <span className="text-sm font-medium">图层</span>
          <span className="text-xs text-gray-500">({layers.length})</span>
        </div>
        <button
          onClick={addLayer}
          className="p-1.5 rounded bg-[#6c5ce7] hover:bg-[#5a4bd6] transition-colors"
          title="新建图层"
        >
          <Plus size={14} />
        </button>
      </div>

      <div className="flex items-center gap-2 px-3 py-2 border-b border-[#2a2d34]">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={applyToAllFrames}
            onChange={(e) => setApplyToAllFrames(e.target.checked)}
            className="w-3.5 h-3.5 accent-[#6c5ce7]"
          />
          <span className="text-xs text-gray-400">应用到全部帧</span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={displayLayers.map((l) => l.id)}
            strategy={verticalListSortingStrategy}
          >
            {displayLayers.map((layer) => (
              <SortableLayerItem
                key={layer.id}
                layer={layer}
                isActive={currentLayerId === layer.id}
                applyToAllFrames={applyToAllFrames}
                onSelect={() => setCurrentLayer(layer.id)}
                onToggleVisible={() =>
                  handleLayerChange(layer.id, 'visible', !layer.visible)
                }
                onToggleLocked={() =>
                  handleLayerChange(layer.id, 'locked', !layer.locked)
                }
                onOpacityChange={(opacity) =>
                  handleLayerChange(layer.id, 'opacity', opacity)
                }
                onBlendModeChange={(mode) =>
                  handleLayerChange(layer.id, 'blendMode', mode)
                }
                onNameChange={(name) =>
                  handleLayerChange(layer.id, 'name', name)
                }
                onDuplicate={() => duplicateLayer(layer.id)}
                onDelete={() => deleteLayer(layer.id)}
                onMerge={() => handleMerge(layer.id)}
              />
            ))}
          </SortableContext>
        </DndContext>

        {layers.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-gray-500">
            <Layers size={32} className="mb-2 opacity-50" />
            <p className="text-sm">暂无图层</p>
            <button
              onClick={addLayer}
              className="mt-2 px-3 py-1 text-xs bg-[#6c5ce7] rounded hover:bg-[#5a4bd6] transition-colors text-white"
            >
              新建图层
            </button>
          </div>
        )}
      </div>

      <div className="px-3 py-2 border-t border-[#2a2d34]">
        <div className="grid grid-cols-3 gap-1">
          <button
            onClick={addLayer}
            className="flex flex-col items-center gap-1 p-2 rounded hover:bg-[#2a2d37] transition-colors text-gray-400 hover:text-white"
            title="新建图层"
          >
            <Plus size={14} />
            <span className="text-[10px]">新建</span>
          </button>
          <button
            onClick={() => currentLayerId && duplicateLayer(currentLayerId)}
            disabled={!currentLayerId}
            className="flex flex-col items-center gap-1 p-2 rounded hover:bg-[#2a2d37] transition-colors text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
            title="复制图层"
          >
            <Copy size={14} />
            <span className="text-[10px]">复制</span>
          </button>
          <button
            onClick={() => currentLayerId && deleteLayer(currentLayerId)}
            disabled={!currentLayerId || layers.length <= 1}
            className="flex flex-col items-center gap-1 p-2 rounded hover:bg-[#2a2d37] transition-colors text-gray-400 hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed"
            title="删除图层"
          >
            <Trash2 size={14} />
            <span className="text-[10px]">删除</span>
          </button>
        </div>
      </div>
    </div>
  )
}
