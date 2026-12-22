import type { BuildingArchetype } from '../types'

export const ARCHETYPE_LABELS: Record<BuildingArchetype, string> = {
  house: 'Small house',
  residential: 'Residential building',
  office: 'Office building',
  tower: 'Commercial tower',
  skyscraper: 'Skyscraper',
}

export const ARCHETYPE_FOOTPRINT: Record<BuildingArchetype, { width: number; depth: number; floorHeight: number }> = {
  house: { width: 2.3, depth: 2.3, floorHeight: 0.72 },
  residential: { width: 2.65, depth: 2.4, floorHeight: 0.64 },
  office: { width: 2.95, depth: 2.65, floorHeight: 0.62 },
  tower: { width: 3.15, depth: 3.15, floorHeight: 0.6 },
  skyscraper: { width: 3.4, depth: 3.4, floorHeight: 0.6 },
}

export const LOT_PITCH = 4.5
export const DISTRICT_GAP = 5.4
export const ROAD_WIDTH = 3.2

/** Deterministic 32-bit FNV-1a hash for stable heights, colors, and rotations. */
export function hashString(input: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic pseudo-random in [0, 1). */
export function seededUnit(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

export function floorsToHeight(archetype: BuildingArchetype, floors: number): number {
  const spec = ARCHETYPE_FOOTPRINT[archetype]
  return Math.max(1.15, floors * spec.floorHeight)
}

/** Pleasant sunlit urban district palette aligned with Know You's teal/amber aesthetic. */
export const DISTRICT_PALETTE = [
  '#2c7a7b', // deep teal
  '#3b82a6', // harbor blue
  '#c98c35', // warm amber
  '#4e8a6b', // sage green
  '#7c63a8', // slate violet
  '#b85d52', // terracotta
  '#3f6e8c', // fjord blue
  '#5f914f', // meadow olive
  '#a66a3f', // copper
  '#4f759b', // steel blue
  '#9e5a7c', // dusty plum
  '#2d8c82', // sea glass
]

export function lightenHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  return `#${((1 << 24) + (mix(r) << 16) + (mix(g) << 8) + mix(b)).toString(16).slice(1)}`
}

export function tintHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)))
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)))
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}
