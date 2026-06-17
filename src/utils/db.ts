import { openDB, IDBPDatabase, DBSchema } from 'idb'
import type { Project, Frame, Layer, Palette } from '@/types'
import { builtInPalettes } from '@/data/palettes'

interface PixelStudioDB extends DBSchema {
  projects: {
    key: string
    value: {
      id: string
      name: string
      width: number
      height: number
      thumbnail?: string
      createdAt: number
      updatedAt: number
      activePaletteId: string
    }
    indexes: { 'by-updated': number }
  }
  frames: {
    key: string
    value: {
      id: string
      projectId: string
      index: number
      duration: number
      thumbnail?: string
    }
    indexes: { 'by-project': string }
  }
  layers: {
    key: string
    value: {
      id: string
      frameId: string
      name: string
      visible: boolean
      locked: boolean
      opacity: number
      blendMode: string
      order: number
    }
    indexes: { 'by-frame': string }
  }
  pixelData: {
    key: string
    value: {
      layerId: string
      data: Uint8ClampedArray
      width: number
      height: number
    }
  }
  palettes: {
    key: string
    value: {
      id: string
      name: string
      type: string
      colors: string[]
      isBuiltIn: boolean
    }
  }
}

let dbPromise: Promise<IDBPDatabase<PixelStudioDB>> | null = null

function getDB(): Promise<IDBPDatabase<PixelStudioDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PixelStudioDB>('pixel-studio-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' })
          projectStore.createIndex('by-updated', 'updatedAt')
        }

        if (!db.objectStoreNames.contains('frames')) {
          const frameStore = db.createObjectStore('frames', { keyPath: 'id' })
          frameStore.createIndex('by-project', 'projectId')
        }

        if (!db.objectStoreNames.contains('layers')) {
          const layerStore = db.createObjectStore('layers', { keyPath: 'id' })
          layerStore.createIndex('by-frame', 'frameId')
        }

        if (!db.objectStoreNames.contains('pixelData')) {
          db.createObjectStore('pixelData', { keyPath: 'layerId' })
        }

        if (!db.objectStoreNames.contains('palettes')) {
          db.createObjectStore('palettes', { keyPath: 'id' })
        }
      }
    })

    dbPromise.then(async (db) => {
      const tx = db.transaction('palettes', 'readwrite')
      const existing = await tx.store.getAll()
      if (existing.length === 0) {
        for (const palette of builtInPalettes) {
          await tx.store.put(palette)
        }
      }
      await tx.done
    })
  }
  return dbPromise
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(
    ['projects', 'frames', 'layers', 'pixelData', 'palettes'],
    'readwrite'
  )

  await tx.objectStore('projects').put({
    id: project.id,
    name: project.name,
    width: project.width,
    height: project.height,
    thumbnail: project.thumbnail,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    activePaletteId: project.activePaletteId
  })

  for (const palette of project.palettes) {
    if (!palette.isBuiltIn) {
      await tx.objectStore('palettes').put(palette)
    }
  }

  for (let i = 0; i < project.frames.length; i++) {
    const frame = project.frames[i]
    await tx.objectStore('frames').put({
      id: frame.id,
      projectId: project.id,
      index: i,
      duration: frame.duration,
      thumbnail: frame.thumbnail
    })

    const sortedLayers = [...frame.layers].sort((a, b) => {
      const orderA = frame.layers.indexOf(a)
      const orderB = frame.layers.indexOf(b)
      return orderA - orderB
    })

    for (let j = 0; j < sortedLayers.length; j++) {
      const layer = sortedLayers[j]
      await tx.objectStore('layers').put({
        id: layer.id,
        frameId: frame.id,
        name: layer.name,
        visible: layer.visible,
        locked: layer.locked,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        order: j
      })

      if (layer.pixels) {
        await tx.objectStore('pixelData').put({
          layerId: layer.id,
          data: layer.pixels.data,
          width: layer.pixels.width,
          height: layer.pixels.height
        })
      }
    }
  }

  await tx.done
}

export async function loadProject(projectId: string): Promise<Project | null> {
  const db = await getDB()
  const tx = db.transaction(
    ['projects', 'frames', 'layers', 'pixelData', 'palettes'],
    'readonly'
  )

  const projectData = await tx.objectStore('projects').get(projectId)
  if (!projectData) return null

  const framesData = await tx.objectStore('frames').index('by-project').getAll(projectId)
  framesData.sort((a, b) => a.index - b.index)

  const frames: Frame[] = []
  for (const frameData of framesData) {
    const layersData = await tx.objectStore('layers').index('by-frame').getAll(frameData.id)
    layersData.sort((a, b) => a.order - b.order)

    const layers: Layer[] = []
    for (const layerData of layersData) {
      const pixelData = await tx.objectStore('pixelData').get(layerData.id)
      layers.push({
        id: layerData.id,
        name: layerData.name,
        visible: layerData.visible,
        locked: layerData.locked,
        opacity: layerData.opacity,
        blendMode: layerData.blendMode as GlobalCompositeOperation,
        pixels: pixelData
          ? new ImageData(
              new Uint8ClampedArray(pixelData.data),
              pixelData.width,
              pixelData.height
            )
          : null
      })
    }

    frames.push({
      id: frameData.id,
      duration: frameData.duration,
      layers,
      thumbnail: frameData.thumbnail
    })
  }

  const palettesData = await tx.objectStore('palettes').getAll()
  await tx.done

  const palettes: Palette[] = palettesData.map(p => ({
    ...p,
    type: p.type as Palette['type']
  }))

  return {
    id: projectData.id,
    name: projectData.name,
    width: projectData.width,
    height: projectData.height,
    frames,
    thumbnail: projectData.thumbnail,
    createdAt: projectData.createdAt,
    updatedAt: projectData.updatedAt,
    activePaletteId: projectData.activePaletteId,
    palettes
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(
    ['projects', 'frames', 'layers', 'pixelData'],
    'readwrite'
  )

  const framesData = await tx.objectStore('frames').index('by-project').getAll(projectId)

  for (const frameData of framesData) {
    const layersData = await tx.objectStore('layers').index('by-frame').getAll(frameData.id)
    for (const layerData of layersData) {
      await tx.objectStore('pixelData').delete(layerData.id)
      await tx.objectStore('layers').delete(layerData.id)
    }
    await tx.objectStore('frames').delete(frameData.id)
  }

  await tx.objectStore('projects').delete(projectId)
  await tx.done
}

export async function listProjects(): Promise<
  Array<{
    id: string
    name: string
    width: number
    height: number
    thumbnail?: string
    updatedAt: number
    frameCount: number
  }>
> {
  const db = await getDB()
  const tx = db.transaction(['projects', 'frames'], 'readonly')

  const projects = await tx.objectStore('projects').index('by-updated').getAll()
  projects.sort((a, b) => b.updatedAt - a.updatedAt)
  const result = []

  for (const project of projects) {
    const frames = await tx.objectStore('frames').index('by-project').getAll(project.id)
    result.push({
      id: project.id,
      name: project.name,
      width: project.width,
      height: project.height,
      thumbnail: project.thumbnail,
      updatedAt: project.updatedAt,
      frameCount: frames.length
    })
  }

  await tx.done
  return result
}

export async function savePalette(palette: Palette): Promise<void> {
  if (palette.isBuiltIn) return
  const db = await getDB()
  await db.put('palettes', palette)
}

export async function getPalettes(): Promise<Palette[]> {
  const db = await getDB()
  return (await db.getAll('palettes')) as Palette[]
}

export async function deletePalette(paletteId: string): Promise<void> {
  const db = await getDB()
  const palette = await db.get('palettes', paletteId)
  if (palette && !palette.isBuiltIn) {
    await db.delete('palettes', paletteId)
  }
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`
}
