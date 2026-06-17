import { useEffect, useRef, useCallback } from 'react'
import type { Project } from '@/types'
import { saveProject } from '@/utils/db'

export interface UseAutoSaveOptions {
  project: Project | null
  enabled?: boolean
  debounceTime?: number
  onSaveStart?: () => void
  onSaveSuccess?: () => void
  onSaveError?: (error: Error) => void
}

export function useAutoSave(options: UseAutoSaveOptions) {
  const {
    project,
    enabled = true,
    debounceTime = 1000,
    onSaveStart,
    onSaveSuccess,
    onSaveError
  } = options

  const debounceTimerRef = useRef<number | null>(null)
  const isSavingRef = useRef(false)
  const hasPendingChangesRef = useRef(false)
  const lastSavedProjectRef = useRef<Project | null>(null)

  const performSave = useCallback(async (projectToSave: Project) => {
    if (!enabled || !projectToSave) return

    try {
      isSavingRef.current = true
      onSaveStart?.()

      await saveProject(projectToSave)
      lastSavedProjectRef.current = projectToSave
      hasPendingChangesRef.current = false

      onSaveSuccess?.()
    } catch (error) {
      console.error('Auto save failed:', error)
      onSaveError?.(error instanceof Error ? error : new Error('Unknown save error'))
    } finally {
      isSavingRef.current = false
    }
  }, [enabled, onSaveStart, onSaveSuccess, onSaveError])

  const scheduleSave = useCallback(() => {
    if (!enabled || !project) return

    hasPendingChangesRef.current = true

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
    }

    debounceTimerRef.current = window.setTimeout(() => {
      if (project) {
        performSave(project)
      }
    }, debounceTime)
  }, [enabled, project, debounceTime, performSave])

  const saveNow = useCallback(async () => {
    if (!enabled || !project) return false

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }

    await performSave(project)
    return true
  }, [enabled, project, performSave])

  const forceSave = useCallback(async (projectToSave: Project) => {
    if (!enabled) return false
    await performSave(projectToSave)
    return true
  }, [enabled, performSave])

  useEffect(() => {
    if (enabled && project) {
      const projectString = JSON.stringify({
        name: project.name,
        frames: project.frames.map(f => ({
          id: f.id,
          duration: f.duration,
          layers: f.layers.map(l => ({
            id: l.id,
            name: l.name,
            visible: l.visible,
            locked: l.locked,
            opacity: l.opacity,
            blendMode: l.blendMode,
            pixels: l.pixels?.data.toString()
          }))
        })),
        palettes: project.palettes,
        activePaletteId: project.activePaletteId
      })

      const lastSavedString = lastSavedProjectRef.current
        ? JSON.stringify({
            name: lastSavedProjectRef.current.name,
            frames: lastSavedProjectRef.current.frames.map(f => ({
              id: f.id,
              duration: f.duration,
              layers: f.layers.map(l => ({
                id: l.id,
                name: l.name,
                visible: l.visible,
                locked: l.locked,
                opacity: l.opacity,
                blendMode: l.blendMode,
                pixels: l.pixels?.data.toString()
              }))
            })),
            palettes: lastSavedProjectRef.current.palettes,
            activePaletteId: lastSavedProjectRef.current.activePaletteId
          })
        : null

      if (projectString !== lastSavedString) {
        scheduleSave()
      }
    }
  }, [project, enabled, scheduleSave])

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasPendingChangesRef.current || isSavingRef.current) {
        e.preventDefault()
        e.returnValue = ''
        return ''
      }
    }

    if (enabled) {
      window.addEventListener('beforeunload', handleBeforeUnload)
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
    }
  }, [enabled])

  return {
    isSaving: isSavingRef.current,
    hasPendingChanges: hasPendingChangesRef.current,
    scheduleSave,
    saveNow,
    forceSave
  }
}

export function useDebouncedCallback<T extends (...args: any[]) => void>(
  callback: T,
  delay: number,
  enabled: boolean = true
) {
  const callbackRef = useRef(callback)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    callbackRef.current = callback
  }, [callback])

  const debouncedCallback = useCallback((...args: Parameters<T>) => {
    if (!enabled) return

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }

    timerRef.current = window.setTimeout(() => {
      callbackRef.current(...args)
    }, delay)
  }, [delay, enabled])

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  return {
    debouncedCallback,
    cancel,
    flush
  }
}
