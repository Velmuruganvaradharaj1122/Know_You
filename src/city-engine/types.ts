export type BuildingArchetype =
  | 'house'
  | 'residential'
  | 'office'
  | 'tower'
  | 'skyscraper'

export type CityKind = 'career' | 'dev'

export interface BuildingMetadata {
  // Common display fields
  subtitle?: string
  badge?: string
  tags?: string[]
  url?: string
  urlLabel?: string
  details: Array<{ label: string; value: string }>
  simulated?: boolean
  kindLabel?: string
}

export interface BuildingNode {
  id: string
  index: number
  name: string
  archetype: BuildingArchetype
  floors: number
  height: number
  width: number
  depth: number
  x: number
  z: number
  rotationY: number
  districtId: string
  districtName: string
  color: string
  accentColor: string
  /** Optional annex/extension scale factor (0 = no extension, >0 = wing attached) */
  extensionScale?: number
  extensionSide?: number
  meta: BuildingMetadata
}

export interface DistrictZone {
  id: string
  name: string
  color: string
  padColor: string
  x: number
  z: number
  width: number
  depth: number
  buildingCount: number
  label: string
  isPrimary?: boolean
}

export interface RoadSegment {
  x: number
  z: number
  width: number
  depth: number
  orientation: 'h' | 'v'
}

export interface VehicleSpec {
  id: string
  label: string
  color: string
  summary: string
}

export interface CityBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  width: number
  depth: number
  radius: number
  centerX: number
  centerZ: number
}

export interface CityPlan {
  kind: CityKind
  title: string
  subtitle: string
  buildings: BuildingNode[]
  districts: DistrictZone[]
  roads: RoadSegment[]
  roadXs: number[]
  roadZs: number[]
  vehicles: VehicleSpec[]
  bounds: CityBounds
  stats: Array<{ label: string; value: string }>
  generatedAt: string
}

export type CameraPreset = 'overview' | 'skyline' | 'street' | 'top'

export interface CameraTarget {
  position: [number, number, number]
  target: [number, number, number]
  key: number
}
