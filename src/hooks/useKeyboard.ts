import { useEffect, useCallback } from 'react'
import type { ToolType, SymmetryMode } from '@/types'

export interface KeyboardShortcuts {
  onUndo?: () => void
  onRedo?: () => void
  onToolChange?: (tool: ToolType) => void
  onSymmetryChange?: (mode: SymmetryMode) => void
  onZoomIn?: () => void
  onZoomOut?: () => void
  onResetView?: () => void
  onToggleGrid?: () => void
  onPlayPause?: () => void
  onStepForward?: () => void
  onStepBackward?: () => void
  onDelete?: () => void
  onEscape?: () => void
  onSave?: () => void
}

export function useKeyboard(shortcuts: KeyboardShortcuts, enabled: boolean = true) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!enabled) return

    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
    const ctrlOrCmd = isMac ? e.metaKey : e.ctrlKey

    if (ctrlOrCmd && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault()
      shortcuts.onUndo?.()
      return
    }

    if (ctrlOrCmd && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
      e.preventDefault()
      shortcuts.onRedo?.()
      return
    }

    if (ctrlOrCmd && e.key.toLowerCase() === 's') {
      e.preventDefault()
      shortcuts.onSave?.()
      return
    }

    if (!ctrlOrCmd && !e.altKey && !e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 'b':
        case 'p':
          e.preventDefault()
          shortcuts.onToolChange?.('pencil')
          break
        case 'e':
          e.preventDefault()
          shortcuts.onToolChange?.('eraser')
          break
        case 'g':
          e.preventDefault()
          shortcuts.onToolChange?.('fill')
          break
        case 'i':
          e.preventDefault()
          shortcuts.onToolChange?.('eyedropper')
          break
        case 'm':
          e.preventDefault()
          shortcuts.onToolChange?.('marquee')
          break
        case 'h':
          e.preventDefault()
          shortcuts.onSymmetryChange?.('horizontal')
          break
        case 'v':
          e.preventDefault()
          shortcuts.onSymmetryChange?.('vertical')
          break
        case 'q':
          e.preventDefault()
          shortcuts.onSymmetryChange?.('quadrant')
          break
        case 'n':
          e.preventDefault()
          shortcuts.onSymmetryChange?.('none')
          break
        case ']':
        case '=':
          e.preventDefault()
          shortcuts.onZoomIn?.()
          break
        case '[':
        case '-':
          e.preventDefault()
          shortcuts.onZoomOut?.()
          break
        case '0':
          e.preventDefault()
          shortcuts.onResetView?.()
          break
        case 'r':
          e.preventDefault()
          shortcuts.onToggleGrid?.()
          break
        case ' ':
          e.preventDefault()
          shortcuts.onPlayPause?.()
          break
        case '.':
          e.preventDefault()
          shortcuts.onStepForward?.()
          break
        case ',':
          e.preventDefault()
          shortcuts.onStepBackward?.()
          break
        case 'delete':
        case 'backspace':
          e.preventDefault()
          shortcuts.onDelete?.()
          break
        case 'escape':
          e.preventDefault()
          shortcuts.onEscape?.()
          break
      }
    }

    if (e.key === 'F5') {
      e.preventDefault()
      shortcuts.onPlayPause?.()
    }
  }, [enabled, shortcuts])

  useEffect(() => {
    if (enabled) {
      window.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [enabled, handleKeyDown])

  return {
    handleKeyDown
  }
}

export function formatShortcut(key: string, useCtrl: boolean = false, useShift: boolean = false, useAlt: boolean = false): string {
  const parts: string[] = []
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0

  if (useCtrl) {
    parts.push(isMac ? '⌘' : 'Ctrl')
  }
  if (useShift) {
    parts.push(isMac ? '⇧' : 'Shift')
  }
  if (useAlt) {
    parts.push(isMac ? '⌥' : 'Alt')
  }
  parts.push(key.toUpperCase())

  return parts.join(isMac ? '' : '+')
}

export const SHORTCUT_DESCRIPTIONS = {
  undo: { key: 'Z', ctrl: true, description: '撤销' },
  redo: { key: 'Y', ctrl: true, description: '重做' },
  pencil: { key: 'B', description: '铅笔工具' },
  eraser: { key: 'E', description: '橡皮擦工具' },
  fill: { key: 'G', description: '油漆桶工具' },
  eyedropper: { key: 'I', description: '取色器工具' },
  marquee: { key: 'M', description: '选框工具' },
  symmetryHorizontal: { key: 'H', description: '水平对称' },
  symmetryVertical: { key: 'V', description: '垂直对称' },
  symmetryQuadrant: { key: 'Q', description: '四象限对称' },
  symmetryNone: { key: 'N', description: '关闭对称' },
  zoomIn: { key: ']', description: '放大' },
  zoomOut: { key: '[', description: '缩小' },
  resetView: { key: '0', description: '重置视图' },
  toggleGrid: { key: 'R', description: '切换网格' },
  playPause: { key: 'Space', description: '播放/暂停' },
  stepForward: { key: '.', description: '下一帧' },
  stepBackward: { key: ',', description: '上一帧' },
  delete: { key: 'Delete', description: '删除' },
  escape: { key: 'Esc', description: '取消' },
  save: { key: 'S', ctrl: true, description: '保存' }
}
