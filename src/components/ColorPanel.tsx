import React, { useState, useCallback, type FC } from 'react'
import { Plus, X, ArrowRightLeft, Palette as PaletteIcon, History } from 'lucide-react'
import { useCanvasStore } from '@/store/useCanvasStore'
import { useProjectStore } from '@/store/useProjectStore'
import { parseColor, rgbaToHex, rgbaToHsla, hslaToRgba, hexToRgba } from '@/utils/color'
import type { RGBA, HSLA, Palette } from '@/types'

type ColorFormat = 'hex' | 'rgba' | 'hsla'

type ColorRole = 'foreground' | 'background'

export const ColorPanel: FC = () => {
  const { currentColor, historyColors, setCurrentColor } = useCanvasStore()
  const { currentProject, setActivePalette, addCustomPalette } = useProjectStore()

  const activePaletteId = currentProject?.activePaletteId ?? ''
  const palettes = currentProject?.palettes ?? []

  const [activeFormat, setActiveFormat] = useState<ColorFormat>('hex')
  const [activeRole, setActiveRole] = useState<ColorRole>('foreground')
  const [backgroundColor, setBackgroundColor] = useState<RGBA>({ r: 255, g: 255, b: 255, a: 1 })
  const [hexInput, setHexInput] = useState('')
  const [rgbaInput, setRgbaInput] = useState({ r: 0, g: 0, b: 0, a: 1 })
  const [hslaInput, setHslaInput] = useState<HSLA>({ h: 0, s: 0, l: 0, a: 1 })
  const [inputError, setInputError] = useState(false)
  const [showNewPaletteModal, setShowNewPaletteModal] = useState(false)
  const [newPaletteName, setNewPaletteName] = useState('')
  const [newPaletteColors, setNewPaletteColors] = useState<string[]>(['#000000', '#ffffff'])

  const activeColor = activeRole === 'foreground' ? currentColor : backgroundColor

  React.useEffect(() => {
    const color = activeColor
    setHexInput(rgbaToHex(color.r, color.g, color.b, color.a))
    setRgbaInput({ r: color.r, g: color.g, b: color.b, a: color.a })
    setHslaInput(rgbaToHsla(color.r, color.g, color.b, color.a))
    setInputError(false)
  }, [activeColor])

  const updateColor = useCallback((color: RGBA) => {
    if (activeRole === 'foreground') {
      setCurrentColor(color)
    } else {
      setBackgroundColor(color)
    }
    setInputError(false)
  }, [activeRole, setCurrentColor])

  const handleHexChange = (value: string) => {
    setHexInput(value)
    const parsed = parseColor(value)
    if (parsed) {
      updateColor(parsed)
    } else {
      setInputError(true)
    }
  }

  const handleRgbaChange = (channel: keyof typeof rgbaInput, value: number) => {
    const newRgba = { ...rgbaInput, [channel]: value }
    setRgbaInput(newRgba)
    updateColor(newRgba)
  }

  const handleHslaChange = (channel: keyof HSLA, value: number) => {
    const newHsla = { ...hslaInput, [channel]: value }
    setHslaInput(newHsla)
    const rgba = hslaToRgba(newHsla.h, newHsla.s, newHsla.l, newHsla.a)
    updateColor(rgba)
  }

  const handlePaletteColorClick = (hexColor: string) => {
    const rgba = hexToRgba(hexColor)
    updateColor(rgba)
  }

  const handleHistoryColorClick = (color: RGBA) => {
    updateColor(color)
  }

  const handleSwapColors = () => {
    const temp = { ...currentColor }
    setCurrentColor(backgroundColor)
    setBackgroundColor(temp)
  }

  const handleAddToNewPalette = () => {
    const hex = rgbaToHex(currentColor.r, currentColor.g, currentColor.b)
    if (!newPaletteColors.includes(hex)) {
      setNewPaletteColors([...newPaletteColors, hex])
    }
  }

  const handleRemoveFromNewPalette = (index: number) => {
    setNewPaletteColors(newPaletteColors.filter((_, i) => i !== index))
  }

  const handleCreatePalette = () => {
    if (!newPaletteName.trim() || newPaletteColors.length === 0) return
    addCustomPalette({
      name: newPaletteName.trim(),
      type: 'custom',
      colors: newPaletteColors
    })
    setNewPaletteName('')
    setNewPaletteColors(['#000000', '#ffffff'])
    setShowNewPaletteModal(false)
  }

  const getActivePalette = (): Palette | undefined => {
    return palettes.find((p) => p.id === activePaletteId)
  }

  const formatColorValue = (format: ColorFormat): string => {
    const { r, g, b, a } = activeColor
    switch (format) {
      case 'hex':
        return rgbaToHex(r, g, b, a)
      case 'rgba':
        return `rgba(${r}, ${g}, ${b}, ${a})`
      case 'hsla': {
        const { h, s, l } = rgbaToHsla(r, g, b, a)
        return `hsla(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%, ${a})`
      }
    }
  }

  const activePalette = getActivePalette()

  return (
    <div className="w-72 bg-[#1a1d24] border-l border-[#2a2d34] text-white flex flex-col">
      <div className="p-4 border-b border-[#2a2d34]">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <PaletteIcon size={16} />
          颜色面板
        </h3>

        <div className="flex items-center justify-center gap-3 mb-4">
          <div
            className={`w-16 h-16 rounded-lg border-2 cursor-pointer transition-all ${
              activeRole === 'foreground' ? 'border-[#6c5ce7]' : 'border-[#3a3d44]'
            }`}
            style={{ backgroundColor: `rgba(${currentColor.r}, ${currentColor.g}, ${currentColor.b}, ${currentColor.a})` }}
            onClick={() => setActiveRole('foreground')}
            title="前景色"
          />
          <button
            onClick={handleSwapColors}
            className="p-2 rounded hover:bg-[#2a2d34] transition-colors"
            title="交换颜色"
          >
            <ArrowRightLeft size={18} />
          </button>
          <div
            className={`w-16 h-16 rounded-lg border-2 cursor-pointer transition-all ${
              activeRole === 'background' ? 'border-[#6c5ce7]' : 'border-[#3a3d44]'
            }`}
            style={{ backgroundColor: `rgba(${backgroundColor.r}, ${backgroundColor.g}, ${backgroundColor.b}, ${backgroundColor.a})` }}
            onClick={() => setActiveRole('background')}
            title="背景色"
          />
        </div>

        <div className="flex gap-1 mb-3">
          {(['hex', 'rgba', 'hsla'] as ColorFormat[]).map((format) => (
            <button
              key={format}
              onClick={() => setActiveFormat(format)}
              className={`flex-1 py-1.5 text-xs rounded transition-colors ${
                activeFormat === format
                  ? 'bg-[#6c5ce7] text-white'
                  : 'bg-[#2a2d34] hover:bg-[#3a3d44]'
              }`}
            >
              {format.toUpperCase()}
            </button>
          ))}
        </div>

        {activeFormat === 'hex' && (
          <div>
            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexChange(e.target.value.toUpperCase())}
              className={`w-full px-3 py-2 bg-[#2a2d34] border rounded text-sm font-mono ${
                inputError ? 'border-red-500' : 'border-[#3a3d44]'
              } focus:outline-none focus:border-[#6c5ce7]`}
              placeholder="#000000"
            />
          </div>
        )}

        {activeFormat === 'rgba' && (
          <div className="space-y-2">
            {(['r', 'g', 'b'] as const).map((channel) => (
              <div key={channel} className="flex items-center gap-2">
                <span className="text-xs w-6 uppercase">{channel}</span>
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={rgbaInput[channel]}
                  onChange={(e) => handleRgbaChange(channel, Number(e.target.value))}
                  className="flex-1 accent-[#6c5ce7]"
                />
                <input
                  type="number"
                  min="0"
                  max="255"
                  value={rgbaInput[channel]}
                  onChange={(e) => handleRgbaChange(channel, Math.min(255, Math.max(0, Number(e.target.value))))}
                  className="w-14 px-2 py-1 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm text-center focus:outline-none focus:border-[#6c5ce7]"
                />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="text-xs w-6">A</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={rgbaInput.a}
                onChange={(e) => handleRgbaChange('a', Number(e.target.value))}
                className="flex-1 accent-[#6c5ce7]"
              />
              <input
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={rgbaInput.a}
                onChange={(e) => handleRgbaChange('a', Math.min(1, Math.max(0, Number(e.target.value))))}
                className="w-14 px-2 py-1 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm text-center focus:outline-none focus:border-[#6c5ce7]"
              />
            </div>
          </div>
        )}

        {activeFormat === 'hsla' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs w-6">H</span>
              <input
                type="range"
                min="0"
                max="360"
                value={hslaInput.h}
                onChange={(e) => handleHslaChange('h', Number(e.target.value))}
                className="flex-1 accent-[#6c5ce7]"
              />
              <input
                type="number"
                min="0"
                max="360"
                value={Math.round(hslaInput.h)}
                onChange={(e) => handleHslaChange('h', Math.min(360, Math.max(0, Number(e.target.value))))}
                className="w-14 px-2 py-1 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm text-center focus:outline-none focus:border-[#6c5ce7]"
              />
            </div>
            {(['s', 'l'] as const).map((channel) => (
              <div key={channel} className="flex items-center gap-2">
                <span className="text-xs w-6 uppercase">{channel}</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={hslaInput[channel]}
                  onChange={(e) => handleHslaChange(channel, Number(e.target.value))}
                  className="flex-1 accent-[#6c5ce7]"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={Math.round(hslaInput[channel])}
                  onChange={(e) => handleHslaChange(channel, Math.min(100, Math.max(0, Number(e.target.value))))}
                  className="w-14 px-2 py-1 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm text-center focus:outline-none focus:border-[#6c5ce7]"
                />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="text-xs w-6">A</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={hslaInput.a}
                onChange={(e) => handleHslaChange('a', Number(e.target.value))}
                className="flex-1 accent-[#6c5ce7]"
              />
              <input
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={hslaInput.a}
                onChange={(e) => handleHslaChange('a', Math.min(1, Math.max(0, Number(e.target.value))))}
                className="w-14 px-2 py-1 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm text-center focus:outline-none focus:border-[#6c5ce7]"
              />
            </div>
          </div>
        )}

        <div className="mt-3 px-3 py-2 bg-[#2a2d34] rounded text-xs font-mono text-gray-300 truncate">
          {formatColorValue(activeFormat)}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4 border-b border-[#2a2d34]">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-gray-400 uppercase">调色板</h4>
            <button
              onClick={() => setShowNewPaletteModal(true)}
              className="p-1.5 rounded hover:bg-[#2a2d34] transition-colors"
              title="创建调色板"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {palettes.map((palette) => (
              <button
                key={palette.id}
                onClick={() => setActivePalette(palette.id)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  activePaletteId === palette.id
                    ? 'bg-[#6c5ce7] text-white'
                    : 'bg-[#2a2d34] hover:bg-[#3a3d44]'
                }`}
              >
                {palette.name}
              </button>
            ))}
          </div>

          {activePalette && (
            <div className="grid grid-cols-8 gap-1">
              {activePalette.colors.map((color, index) => (
                <button
                  key={index}
                  className="w-6 h-6 rounded border border-[#3a3d44] hover:scale-110 transition-transform"
                  style={{ backgroundColor: color }}
                  onClick={() => handlePaletteColorClick(color)}
                  title={color}
                />
              ))}
            </div>
          )}
        </div>

        {historyColors.length > 0 && (
          <div className="p-4">
            <h4 className="text-xs font-semibold text-gray-400 uppercase mb-3 flex items-center gap-2">
              <History size={14} />
              历史颜色
            </h4>
            <div className="grid grid-cols-8 gap-1">
              {historyColors.map((color, index) => (
                <button
                  key={index}
                  className="w-6 h-6 rounded border border-[#3a3d44] hover:scale-110 transition-transform"
                  style={{ backgroundColor: `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})` }}
                  onClick={() => handleHistoryColorClick(color)}
                  title={`rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {showNewPaletteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#1a1d24] border border-[#2a2d34] rounded-lg p-4 w-80">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">创建自定义调色板</h3>
              <button
                onClick={() => setShowNewPaletteModal(false)}
                className="p-1 rounded hover:bg-[#2a2d34] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">调色板名称</label>
                <input
                  type="text"
                  value={newPaletteName}
                  onChange={(e) => setNewPaletteName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#2a2d34] border border-[#3a3d44] rounded text-sm focus:outline-none focus:border-[#6c5ce7]"
                  placeholder="输入调色板名称"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs text-gray-400">颜色列表</label>
                  <button
                    onClick={handleAddToNewPalette}
                    className="text-xs text-[#6c5ce7] hover:underline"
                  >
                    添加当前颜色
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 min-h-[40px] p-2 bg-[#2a2d34] rounded">
                  {newPaletteColors.map((color, index) => (
                    <div key={index} className="relative group">
                      <button
                        className="w-8 h-8 rounded border border-[#3a3d44]"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                      <button
                        onClick={() => handleRemoveFromNewPalette(index)}
                        className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={handleCreatePalette}
                disabled={!newPaletteName.trim() || newPaletteColors.length === 0}
                className="w-full py-2 bg-[#6c5ce7] hover:bg-[#5c4cd7] disabled:opacity-50 disabled:cursor-not-allowed rounded text-sm font-medium transition-colors"
              >
                创建调色板
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
