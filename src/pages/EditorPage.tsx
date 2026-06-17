import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Save, Download, Upload, X, Check } from 'lucide-react'
import { Toolbar } from '@/components/Toolbar'
import { LayerPanel } from '@/components/LayerPanel'
import { ColorPanel } from '@/components/ColorPanel'
import { TimelinePanel } from '@/components/TimelinePanel'
import { useCanvas } from '@/hooks/useCanvas'
import { useKeyboard } from '@/hooks/useKeyboard'
import { useAutoSave } from '@/hooks/useAutoSave'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useLayerStore } from '@/store/useLayerStore'
import { useAnimationStore } from '@/store/useAnimationStore'
import { useProjectStore } from '@/store/useProjectStore'
import type { ExportConfig } from '@/types'
import { ExportEngine } from '@/engine/ExportEngine'
import { importGif, importImageAsFrame } from '@/engine/AnimationEngine'

export const EditorPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const canvasContainerRef = useRef<HTMLDivElement>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)
  const [isExporting, setIsExporting] = useState(false)

  const canvasState = useCanvasStore()
  const layerState = useLayerStore()
  const animationState = useAnimationStore()
  const projectState = useProjectStore()

  const currentProject = projectState.currentProject

  const {
    isReady,
    render,
    undo,
    redo,
    canUndo,
    canRedo,
    setTool,
    setBrush,
    setColor,
    setSymmetry,
    setZoom,
    setPan,
    setShowGrid,
    setCanvasSize,
    resetView,
    getEngine,
    getToolManager,
    getUndoManager
  } = useCanvas({
    containerRef: canvasContainerRef,
    width: currentProject?.width || 32,
    height: currentProject?.height || 32
  })

  const handleEyedropperPick = useCallback((color: any) => {
    setColor(color)
  }, [setColor])

  useEffect(() => {
    const toolManager = getToolManager()
    if (toolManager) {
      const eyedropper = toolManager.getTool('eyedropper') as any
      if (eyedropper && 'setOnColorPick' in eyedropper) {
        eyedropper.setOnColorPick(handleEyedropperPick)
      }
    }
  }, [getToolManager, handleEyedropperPick])

  const { isSaving: autoSaveIsSaving, hasPendingChanges, saveNow, forceSave } = useAutoSave({
    project: currentProject,
    enabled: true,
    debounceTime: 1000,
    onSaveStart: () => setIsSaving(true),
    onSaveSuccess: () => setIsSaving(false),
    onSaveError: () => setIsSaving(false)
  })

  const handlePlayPause = useCallback(() => {
    animationState.togglePlaying()
  }, [animationState])

  const handleStepForward = useCallback(() => {
    animationState.stepFrame(1)
  }, [animationState])

  const handleStepBackward = useCallback(() => {
    animationState.stepFrame(-1)
  }, [animationState])

  const handleSave = useCallback(async () => {
    if (currentProject) {
      await saveNow()
    }
  }, [currentProject, saveNow])

  const handleExport = useCallback(() => {
    setShowExportDialog(true)
  }, [])

  const handleUndo = useCallback(() => {
    undo()
  }, [undo])

  const handleRedo = useCallback(() => {
    redo()
  }, [redo])

  useKeyboard({
    onUndo: handleUndo,
    onRedo: handleRedo,
    onToolChange: setTool,
    onSymmetryChange: (mode) => setSymmetry(mode),
    onZoomIn: () => setZoom(Math.min(64, canvasState.zoom + 2)),
    onZoomOut: () => setZoom(Math.max(1, canvasState.zoom - 2)),
    onResetView: resetView,
    onToggleGrid: () => setShowGrid(!canvasState.showGrid),
    onPlayPause: handlePlayPause,
    onStepForward: handleStepForward,
    onStepBackward: handleStepBackward,
    onSave: handleSave,
    onEscape: () => {
      setShowExportDialog(false)
      setShowImportDialog(false)
    }
  }, true)

  useEffect(() => {
    if (isReady && currentProject) {
      const currentFrame = currentProject.frames[animationState.currentFrameIndex]
      if (currentFrame) {
        render(
          currentFrame.layers,
          currentProject.frames,
          animationState.currentFrameIndex
        )
      }
    }
  }, [isReady, currentProject, animationState.currentFrameIndex, render])

  const currentLayers = layerState.getCurrentLayers()

  useEffect(() => {
    if (isReady && currentProject) {
      const currentFrame = currentProject.frames[animationState.currentFrameIndex]
      if (currentFrame) {
        render(
          currentLayers,
          currentProject.frames,
          animationState.currentFrameIndex
        )
      }
    }
  }, [isReady, currentProject, currentLayers, animationState.currentFrameIndex, render])

  useEffect(() => {
    if (!projectId) {
      navigate('/')
      return
    }

    const loadProjectData = async () => {
      await projectState.openProject(projectId)
      const project = projectState.currentProject
      if (project) {
        setCanvasSize(project.width, project.height)
        if (project.frames.length > 0) {
          const firstFrame = project.frames[0]
          layerState.setCurrentLayer(firstFrame.layers[0]?.id || '')
        }
      }
    }

    loadProjectData()
  }, [projectId, navigate, projectState, layerState, setCanvasSize])

  const handleExportSubmit = async (config: ExportConfig) => {
    if (!currentProject) return

    setIsExporting(true)
    setExportProgress(0)

    try {
      const exportEngine = new ExportEngine(currentProject.width, currentProject.height)
      const blob = await exportEngine.export(
        currentProject.frames,
        config,
        (progress) => setExportProgress(progress)
      )

      const filename = `${currentProject.name}_${Date.now()}.${config.format}`
      await exportEngine.downloadFile(blob, filename)
      setShowExportDialog(false)
    } catch (error) {
      console.error('Export failed:', error)
      alert('导出失败，请重试')
    } finally {
      setIsExporting(false)
      setExportProgress(0)
    }
  }

  const handleImportGif = async (file: File) => {
    try {
      const frames = await importGif(file)
      for (const frame of frames) {
        const project = projectState.currentProject
        if (project) {
          const insertIndex = project.frames.length
          const newLayers = frame.layers.map(layer => ({
            ...layer,
            id: layer.id
          }))
          const newFrame = {
            ...frame,
            layers: newLayers
          }
          project.frames.push(newFrame)
          animationState.setCurrentFrame(insertIndex)
          projectState.markDirty()
        }
      }
      setShowImportDialog(false)
    } catch (error) {
      console.error('Import failed:', error)
      alert('导入失败，请重试')
    }
  }

  const handleImportImage = async (file: File) => {
    try {
      const img = new Image()
      img.src = URL.createObjectURL(file)
      await new Promise((resolve) => {
        img.onload = resolve
      })

      const frames = importImageAsFrame(img, currentProject?.width || 32, currentProject?.height || 32)
      for (const frame of frames) {
        const project = projectState.currentProject
        if (project) {
          const insertIndex = project.frames.length
          project.frames.push(frame)
          animationState.setCurrentFrame(insertIndex)
          projectState.markDirty()
        }
      }
      URL.revokeObjectURL(img.src)
      setShowImportDialog(false)
    } catch (error) {
      console.error('Import failed:', error)
      alert('导入失败，请重试')
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const file = files[0]
    if (file.type === 'image/gif') {
      await handleImportGif(file)
    } else if (file.type.startsWith('image/')) {
      await handleImportImage(file)
    }

    e.target.value = ''
  }

  if (!currentProject) {
    return (
      <div className="min-h-screen bg-[#1a1d24] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#6c5ce7] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">加载项目中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen bg-[#1a1d24] flex flex-col text-white overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-[#1a1d24] border-b border-[#2a2d34]">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-[#2a2d34] rounded transition-colors"
            title="返回项目列表"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="font-medium">{currentProject.name}</h1>
            <p className="text-xs text-gray-400">
              {currentProject.width} × {currentProject.height} · {currentProject.frames.length}帧
            </p>
          </div>
          {isSaving && (
            <span className="text-xs text-[#6c5ce7] flex items-center gap-1">
              <div className="w-2 h-2 bg-[#6c5ce7] rounded-full animate-pulse" />
              保存中...
            </span>
          )}
          {hasPendingChanges && !isSaving && (
            <span className="text-xs text-yellow-500">有未保存的更改</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowImportDialog(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-[#2a2d34] rounded transition-colors"
          >
            <Upload size={16} />
            导入
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-[#2a2d34] rounded transition-colors disabled:opacity-50"
          >
            <Save size={16} />
            保存
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-[#6c5ce7] hover:bg-[#5a4fcf] rounded transition-colors"
          >
            <Download size={16} />
            导出
          </button>
        </div>
      </div>

      <Toolbar
        currentTool={canvasState.currentTool}
        onToolChange={setTool}
        symmetryMode={canvasState.symmetryMode}
        onSymmetryChange={setSymmetry}
        brushSize={canvasState.brush.size}
        onBrushSizeChange={(size) => setBrush({ size })}
        brushShape={canvasState.brush.shape}
        onBrushShapeChange={(shape) => setBrush({ shape })}
        brushJitter={canvasState.brush.jitter}
        onBrushJitterChange={(jitter) => setBrush({ jitter })}
        zoom={canvasState.zoom}
        onZoomIn={() => setZoom(Math.min(64, canvasState.zoom + 2))}
        onZoomOut={() => setZoom(Math.max(1, canvasState.zoom - 2))}
        onResetView={resetView}
        showGrid={canvasState.showGrid}
        onToggleGrid={() => setShowGrid(!canvasState.showGrid)}
        canUndo={canUndo()}
        onUndo={handleUndo}
        canRedo={canRedo()}
        onRedo={handleRedo}
        isPlaying={animationState.isPlaying}
        onPlayPause={handlePlayPause}
        onStepForward={handleStepForward}
        onStepBackward={handleStepBackward}
        onSave={handleSave}
        onExport={handleExport}
      />

      <div className="flex-1 flex overflow-hidden">
        <div className="w-64 bg-[#1a1d24] border-r border-[#2a2d34] overflow-y-auto">
          <ColorPanel />
        </div>

        <div className="flex-1 flex flex-col overflow-hidden">
          <div
            ref={canvasContainerRef}
            className="flex-1 relative overflow-hidden bg-[#1a1d24]"
            style={{ cursor: canvasState.currentTool === 'eyedropper' ? 'crosshair' : 'default' }}
          />
        </div>

        <div className="w-64 bg-[#1a1d24] border-l border-[#2a2d34] overflow-y-auto">
          <LayerPanel />
        </div>
      </div>

      <div className="h-32 bg-[#1a1d24] border-t border-[#2a2d34]">
        <TimelinePanel />
      </div>

      {showExportDialog && (
        <ExportDialog
          onClose={() => setShowExportDialog(false)}
          onExport={handleExportSubmit}
          progress={exportProgress}
          isExporting={isExporting}
        />
      )}

      {showImportDialog && (
        <ImportDialog
          onClose={() => setShowImportDialog(false)}
          onFileChange={handleFileChange}
        />
      )}
    </div>
  )
}

interface ExportDialogProps {
  onClose: () => void
  onExport: (config: ExportConfig) => void
  progress: number
  isExporting: boolean
}

const ExportDialog: React.FC<ExportDialogProps> = ({ onClose, onExport, progress, isExporting }) => {
  const [format, setFormat] = useState<'png' | 'gif' | 'apng' | 'spritesheet'>('png')
  const [scale, setScale] = useState(1)
  const [transparent, setTransparent] = useState(true)
  const [colors, setColors] = useState(256)
  const [fps, setFps] = useState(12)
  const [algorithm, setAlgorithm] = useState<'mediancut' | 'octree'>('mediancut')
  const [cols, setCols] = useState(4)
  const [rows, setRows] = useState(4)
  const [spacing, setSpacing] = useState(0)

  const handleSubmit = () => {
    const config: ExportConfig = {
      format,
      scale,
      transparent,
      paletteAlgorithm: algorithm,
      colors,
      fps,
      cols,
      rows,
      spacing
    }
    onExport(config)
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[#2a2d34] rounded-xl p-6 w-[480px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">导出</h2>
          <button onClick={onClose} className="p-1 hover:bg-[#3a3d44] rounded">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">格式</label>
            <div className="grid grid-cols-4 gap-2">
              {(['png', 'gif', 'apng', 'spritesheet'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFormat(f)}
                  className={`py-2 px-3 rounded text-sm capitalize transition-colors ${
                    format === f
                      ? 'bg-[#6c5ce7] text-white'
                      : 'bg-[#1a1d24] hover:bg-[#3a3d44]'
                  }`}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">缩放比例: {scale}x</label>
            <input
              type="range"
              min="1"
              max="10"
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-full accent-[#6c5ce7]"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="transparent"
              checked={transparent}
              onChange={(e) => setTransparent(e.target.checked)}
              className="accent-[#6c5ce7]"
            />
            <label htmlFor="transparent" className="text-sm">透明背景</label>
          </div>

          {(format === 'gif' || format === 'apng') && (
            <>
              <div>
                <label className="block text-sm text-gray-400 mb-2">FPS: {fps}</label>
                <input
                  type="range"
                  min="1"
                  max="60"
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="w-full accent-[#6c5ce7]"
                />
              </div>
              {format === 'gif' && (
                <>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">颜色数量: {colors}</label>
                    <input
                      type="range"
                      min="2"
                      max="256"
                      value={colors}
                      onChange={(e) => setColors(Number(e.target.value))}
                      className="w-full accent-[#6c5ce7]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">调色板算法</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setAlgorithm('mediancut')}
                        className={`py-2 px-3 rounded text-sm transition-colors ${
                          algorithm === 'mediancut'
                            ? 'bg-[#6c5ce7] text-white'
                            : 'bg-[#1a1d24] hover:bg-[#3a3d44]'
                        }`}
                      >
                        中位切分
                      </button>
                      <button
                        onClick={() => setAlgorithm('octree')}
                        className={`py-2 px-3 rounded text-sm transition-colors ${
                          algorithm === 'octree'
                            ? 'bg-[#6c5ce7] text-white'
                            : 'bg-[#1a1d24] hover:bg-[#3a3d44]'
                        }`}
                      >
                        八叉树
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {format === 'spritesheet' && (
            <>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">列数</label>
                  <input
                    type="number"
                    min="1"
                    max="32"
                    value={cols}
                    onChange={(e) => setCols(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#1a1d24] rounded border border-[#3a3d44] focus:border-[#6c5ce7] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">行数</label>
                  <input
                    type="number"
                    min="1"
                    max="32"
                    value={rows}
                    onChange={(e) => setRows(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#1a1d24] rounded border border-[#3a3d44] focus:border-[#6c5ce7] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">间距</label>
                  <input
                    type="number"
                    min="0"
                    max="32"
                    value={spacing}
                    onChange={(e) => setSpacing(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#1a1d24] rounded border border-[#3a3d44] focus:border-[#6c5ce7] outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {isExporting && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>导出进度</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <div className="h-2 bg-[#1a1d24] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#6c5ce7] transition-all duration-200"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              disabled={isExporting}
              className="flex-1 py-2 bg-[#1a1d24] hover:bg-[#3a3d44] rounded transition-colors disabled:opacity-50"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={isExporting}
              className="flex-1 py-2 bg-[#6c5ce7] hover:bg-[#5a4fcf] rounded transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isExporting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  导出中...
                </>
              ) : (
                <>
                  <Check size={16} />
                  导出
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

interface ImportDialogProps {
  onClose: () => void
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

const ImportDialog: React.FC<ImportDialogProps> = ({ onClose, onFileChange }) => {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-[#2a2d34] rounded-xl p-6 w-[480px]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">导入</h2>
          <button onClick={onClose} className="p-1 hover:bg-[#3a3d44] rounded">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="border-2 border-dashed border-[#3a3d44] rounded-lg p-8 text-center hover:border-[#6c5ce7] transition-colors">
            <Upload size={48} className="mx-auto mb-4 text-gray-400" />
            <p className="text-gray-400 mb-4">支持 PNG、JPG、GIF 格式</p>
            <label className="inline-flex items-center gap-2 px-6 py-2 bg-[#6c5ce7] hover:bg-[#5a4fcf] rounded cursor-pointer transition-colors">
              选择文件
              <input
                type="file"
                accept="image/png,image/jpeg,image/gif"
                onChange={onFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="text-sm text-gray-400">
            <p className="mb-2">• PNG/JPG 图片将作为新帧导入</p>
            <p className="mb-2">• GIF 动图将解析为帧序列</p>
            <p>• 图片尺寸会自动适配项目画布大小</p>
          </div>

          <button
            onClick={onClose}
            className="w-full py-2 bg-[#1a1d24] hover:bg-[#3a3d44] rounded transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}
