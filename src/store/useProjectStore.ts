import { create } from 'zustand'
import type { Project, ProjectConfig, Frame, Layer, Palette } from '@/types'
import { generateId, saveProject, loadProject, deleteProject as dbDeleteProject, listProjects } from '@/utils/db'
import { createEmptyImageData } from '@/utils/color'
import { builtInPalettes, defaultPalette } from '@/data/palettes'

interface ProjectStore {
  projects: Array<{
    id: string
    name: string
    width: number
    height: number
    thumbnail?: string
    updatedAt: number
    frameCount: number
  }>
  currentProject: Project | null
  currentProjectId: string | null
  isLoading: boolean
  isSaving: boolean
  lastSaved: number | null
  loadProjects: () => Promise<void>
  createProject: (config: ProjectConfig) => Promise<Project>
  openProject: (id: string) => Promise<void>
  closeProject: () => void
  updateProjectName: (name: string) => void
  deleteProject: (id: string) => Promise<void>
  duplicateProject: (id: string) => Promise<Project>
  saveCurrentProject: () => Promise<void>
  generateThumbnail: () => string | undefined
  setActivePalette: (paletteId: string) => void
  addCustomPalette: (palette: Omit<Palette, 'id' | 'isBuiltIn'>) => void
  removeCustomPalette: (paletteId: string) => void
  markDirty: () => void
}

function createInitialFrame(
  width: number,
  height: number,
  layerCount: number = 1
): Frame {
  const layers: Layer[] = []
  for (let i = 0; i < layerCount; i++) {
    layers.push({
      id: generateId(),
      name: `Layer ${layerCount - i}`,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
      pixels: createEmptyImageData(width, height)
    })
  }
  return {
    id: generateId(),
    duration: 100,
    layers: layers.reverse()
  }
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  projects: [],
  currentProject: null,
  currentProjectId: null,
  isLoading: false,
  isSaving: false,
  lastSaved: null,

  loadProjects: async () => {
    set({ isLoading: true })
    try {
      const projects = await listProjects()
      set({ projects, isLoading: false })
    } catch (error) {
      console.error('Failed to load projects:', error)
      set({ isLoading: false })
    }
  },

  createProject: async (config) => {
    const now = Date.now()
    const frame = createInitialFrame(config.width, config.height)
    const project: Project = {
      id: generateId(),
      name: config.name || 'Untitled',
      width: config.width,
      height: config.height,
      frames: [frame],
      createdAt: now,
      updatedAt: now,
      activePaletteId: config.paletteId || defaultPalette.id,
      palettes: [...builtInPalettes]
    }

    try {
      await saveProject(project)
      set((state) => ({
        projects: [
          {
            id: project.id,
            name: project.name,
            width: project.width,
            height: project.height,
            thumbnail: project.thumbnail,
            updatedAt: project.updatedAt,
            frameCount: project.frames.length
          },
          ...state.projects
        ],
        currentProject: project,
        currentProjectId: project.id,
        lastSaved: now
      }))
    } catch (error) {
      console.error('Failed to create project:', error)
    }

    return project
  },

  openProject: async (id: string) => {
    set({ isLoading: true })
    try {
      const project = await loadProject(id)
      if (project) {
        set({
          currentProject: project,
          currentProjectId: id,
          isLoading: false,
          lastSaved: Date.now()
        })
      } else {
        set({ isLoading: false })
      }
    } catch (error) {
      console.error('Failed to open project:', error)
      set({ isLoading: false })
    }
  },

  closeProject: () => {
    set({
      currentProject: null,
      currentProjectId: null,
      lastSaved: null
    })
  },

  updateProjectName: (name) => {
    set((state) => {
      if (!state.currentProject) return state
      const updated = { ...state.currentProject, name, updatedAt: Date.now() }
      return { currentProject: updated }
    })
    get().markDirty()
  },

  deleteProject: async (id: string) => {
    try {
      await dbDeleteProject(id)
      set((state) => ({
        projects: state.projects.filter((p) => p.id !== id),
        currentProject: state.currentProjectId === id ? null : state.currentProject,
        currentProjectId: state.currentProjectId === id ? null : state.currentProjectId
      }))
    } catch (error) {
      console.error('Failed to delete project:', error)
    }
  },

  duplicateProject: async (id: string) => {
    const project = await loadProject(id)
    if (!project) throw new Error('Project not found')

    const now = Date.now()
    const newId = generateId()
    const duplicated: Project = {
      ...project,
      id: newId,
      name: `${project.name} Copy`,
      createdAt: now,
      updatedAt: now,
      frames: project.frames.map((frame) => ({
        ...frame,
        id: generateId(),
        layers: frame.layers.map((layer) => ({
          ...layer,
          id: generateId(),
          pixels: layer.pixels
            ? new ImageData(
                new Uint8ClampedArray(layer.pixels.data),
                layer.pixels.width,
                layer.pixels.height
              )
            : null
        }))
      }))
    }

    await saveProject(duplicated)
    await get().loadProjects()
    return duplicated
  },

  saveCurrentProject: async () => {
    const { currentProject } = get()
    if (!currentProject) return

    set({ isSaving: true })
    try {
      const thumbnail = get().generateThumbnail()
      const updated = { ...currentProject, thumbnail, updatedAt: Date.now() }
      await saveProject(updated)
      set((state) => ({
        currentProject: updated,
        isSaving: false,
        lastSaved: Date.now(),
        projects: state.projects.map((p) =>
          p.id === updated.id
            ? {
                ...p,
                name: updated.name,
                thumbnail: updated.thumbnail,
                updatedAt: updated.updatedAt,
                frameCount: updated.frames.length
              }
            : p
        )
      }))
    } catch (error) {
      console.error('Failed to save project:', error)
      set({ isSaving: false })
    }
  },

  generateThumbnail: () => {
    const { currentProject } = get()
    if (!currentProject || currentProject.frames.length === 0) return undefined

    const canvas = document.createElement('canvas')
    const size = 128
    canvas.width = size
    canvas.height = size

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const frame = currentProject.frames[0]
    const scale = size / Math.max(currentProject.width, currentProject.height)
    const offsetX = (size - currentProject.width * scale) / 2
    const offsetY = (size - currentProject.height * scale) / 2

    ctx.fillStyle = '#1a1d24'
    ctx.fillRect(0, 0, size, size)

    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = currentProject.width
    tempCanvas.height = currentProject.height
    const tempCtx = tempCanvas.getContext('2d')
    if (!tempCtx) return undefined

    for (const layer of frame.layers) {
      if (!layer.visible || !layer.pixels) continue
      tempCtx.globalAlpha = layer.opacity
      tempCtx.globalCompositeOperation = layer.blendMode
      tempCtx.putImageData(layer.pixels, 0, 0)
    }

    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tempCanvas, offsetX, offsetY, currentProject.width * scale, currentProject.height * scale)

    return canvas.toDataURL('image/png', 0.8)
  },

  setActivePalette: (paletteId) => {
    set((state) => {
      if (!state.currentProject) return state
      return {
        currentProject: {
          ...state.currentProject,
          activePaletteId: paletteId,
          updatedAt: Date.now()
        }
      }
    })
    get().markDirty()
  },

  addCustomPalette: (palette) => {
    set((state) => {
      if (!state.currentProject) return state
      const newPalette: Palette = {
        ...palette,
        id: generateId(),
        isBuiltIn: false
      }
      return {
        currentProject: {
          ...state.currentProject,
          palettes: [...state.currentProject.palettes, newPalette],
          updatedAt: Date.now()
        }
      }
    })
    get().markDirty()
  },

  removeCustomPalette: (paletteId) => {
    set((state) => {
      if (!state.currentProject) return state
      const palettes = state.currentProject.palettes.filter((p) => p.id !== paletteId || p.isBuiltIn)
      const activePaletteId =
        state.currentProject.activePaletteId === paletteId
          ? defaultPalette.id
          : state.currentProject.activePaletteId
      return {
        currentProject: {
          ...state.currentProject,
          palettes,
          activePaletteId,
          updatedAt: Date.now()
        }
      }
    })
    get().markDirty()
  },

  markDirty: () => {
    set((state) => {
      if (!state.currentProject) return state
      return {
        currentProject: {
          ...state.currentProject,
          updatedAt: Date.now()
        }
      }
    })
  }
}))
