import type { Palette } from '@/types'
import { nesPalette } from './nes'
import { gameboyPalette } from './gameboy'
import { pico8Palette } from './pico8'
import { cgaPalette } from './cga'

export const builtInPalettes: Palette[] = [
  nesPalette,
  gameboyPalette,
  pico8Palette,
  cgaPalette
]

export const getPaletteById = (id: string): Palette | undefined => {
  return builtInPalettes.find(p => p.id === id)
}

export const defaultPalette = pico8Palette
