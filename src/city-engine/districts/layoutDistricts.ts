import type {
  BuildingArchetype,
  BuildingMetadata,
  BuildingNode,
  CityBounds,
  DistrictZone,
  RoadSegment,
} from '../types'
import {
  ARCHETYPE_FOOTPRINT,
  DISTRICT_GAP,
  DISTRICT_PALETTE,
  LOT_PITCH,
  ROAD_WIDTH,
  floorsToHeight,
  hashString,
  lightenHex,
  seededUnit,
  tintHex,
} from '../buildings/buildingPalette'

export interface BuildingInput {
  id: string
  name: string
  archetype: BuildingArchetype
  floors: number
  districtKey: string
  districtName: string
  districtColor?: string
  accentColor?: string
  extensionScale?: number
  meta: BuildingMetadata
}

export interface LayoutResult {
  buildings: BuildingNode[]
  districts: DistrictZone[]
  roads: RoadSegment[]
  roadXs: number[]
  roadZs: number[]
  bounds: CityBounds
}

interface PlacedDistrict {
  key: string
  name: string
  color: string
  items: BuildingInput[]
  cols: number
  rows: number
  width: number
  depth: number
  x: number
  z: number
}

/**
 * Deterministic district & street grid packer.
 * Places every district on a balanced skyline grid with wide avenues between blocks,
 * preserving an exact 1:1 count between BuildingInput[] and BuildingNode[].
 */
export function layoutCityDistricts(inputs: BuildingInput[]): LayoutResult {
  if (inputs.length === 0) {
    return {
      buildings: [],
      districts: [],
      roads: [],
      roadXs: [0],
      roadZs: [0],
      bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20, width: 40, depth: 40, radius: 28, centerX: 0, centerZ: 0 },
    }
  }

  // Group by districtKey while preserving insertion importance.
  const groupMap = new Map<string, { name: string; color?: string; items: BuildingInput[] }>()
  for (const item of inputs) {
    let bucket = groupMap.get(item.districtKey)
    if (!bucket) {
      bucket = { name: item.districtName, color: item.districtColor, items: [] }
      groupMap.set(item.districtKey, bucket)
    }
    bucket.items.push(item)
  }

  // Largest districts first so the skyline feels naturally centered.
  const groups = Array.from(groupMap.entries()).sort((a, b) => b[1].items.length - a[1].items.length)

  // Prepare block dimensions for each district.
  const blocks: PlacedDistrict[] = groups.map(([key, group], idx) => {
    const count = group.items.length
    const cols = Math.max(1, Math.ceil(Math.sqrt(count * 1.15)))
    const rows = Math.max(1, Math.ceil(count / cols))
    const width = cols * LOT_PITCH + 2.2
    const depth = rows * LOT_PITCH + 2.2
    // Place tallest buildings toward the core of each district.
    const sortedItems = [...group.items].sort((a, b) => b.floors - a.floors)
    const color = group.color ?? DISTRICT_PALETTE[idx % DISTRICT_PALETTE.length]
    return {
      key,
      name: group.name,
      color,
      items: sortedItems,
      cols,
      rows,
      width,
      depth,
      x: 0,
      z: 0,
    }
  })

  // Shelf-pack districts into balanced rows targeting a square overall footprint.
  const totalArea = blocks.reduce((acc, b) => acc + (b.width + DISTRICT_GAP) * (b.depth + DISTRICT_GAP), 0)
  const targetRowWidth = Math.max(
    Math.max(...blocks.map(b => b.width)) + DISTRICT_GAP,
    Math.sqrt(totalArea) * 1.12,
  )

  interface Shelf {
    blocks: PlacedDistrict[]
    width: number
    depth: number
  }
  const shelves: Shelf[] = []
  let current: Shelf = { blocks: [], width: 0, depth: 0 }

  for (const block of blocks) {
    const needed = current.blocks.length === 0 ? block.width : current.width + DISTRICT_GAP + block.width
    if (current.blocks.length > 0 && needed > targetRowWidth) {
      shelves.push(current)
      current = { blocks: [block], width: block.width, depth: block.depth }
    } else {
      current.blocks.push(block)
      current.width = needed
      current.depth = Math.max(current.depth, block.depth)
    }
  }
  if (current.blocks.length > 0) shelves.push(current)

  const totalDepth = shelves.reduce((acc, s) => acc + s.depth, 0) + Math.max(0, shelves.length - 1) * DISTRICT_GAP

  const roadXSet = new Set<number>()
  const roadZSet = new Set<number>()

  let cursorZ = -totalDepth / 2
  const districts: DistrictZone[] = []
  const buildings: BuildingNode[] = []
  let buildingIndex = 0

  // Outer perimeter avenue lines
  roadZSet.add(roundRoad(cursorZ - DISTRICT_GAP / 2))

  for (const shelf of shelves) {
    const rowCenterZ = cursorZ + shelf.depth / 2
    let cursorX = -shelf.width / 2
    roadXSet.add(roundRoad(cursorX - DISTRICT_GAP / 2))

    for (const block of shelf.blocks) {
      block.x = cursorX + block.width / 2
      block.z = rowCenterZ

      districts.push({
        id: block.key,
        name: block.name,
        color: block.color,
        padColor: lightenHex(block.color, 0.8),
        x: block.x,
        z: block.z,
        width: block.width,
        depth: block.depth,
        buildingCount: block.items.length,
        label: block.name,
        isPrimary: block.items.length >= 6,
      })

      // Arrange buildings in spiral-from-center order so taller towers anchor the district core.
      const lotCoords = buildCenterOutCoords(block.cols, block.rows, block.items.length)
      const originX = block.x - ((block.cols - 1) * LOT_PITCH) / 2
      const originZ = block.z - ((block.rows - 1) * LOT_PITCH) / 2

      for (let i = 0; i < block.items.length; i++) {
        const input = block.items[i]
        const [col, row] = lotCoords[i]
        const seed = hashString(input.id)
        const footprint = ARCHETYPE_FOOTPRINT[input.archetype]
        const jitterW = 0.88 + seededUnit(seed + 3) * 0.24
        const jitterD = 0.88 + seededUnit(seed + 7) * 0.24
        const height = floorsToHeight(input.archetype, input.floors)
        const shade = 0.78 + seededUnit(seed + 13) * 0.34
        const baseColor = input.archetype === 'house'
          ? lightenHex(block.color, 0.38)
          : input.archetype === 'residential'
            ? lightenHex(block.color, 0.22)
            : tintHex(block.color, shade)

        buildings.push({
          id: input.id,
          index: buildingIndex++,
          name: input.name,
          archetype: input.archetype,
          floors: input.floors,
          height,
          width: footprint.width * jitterW,
          depth: footprint.depth * jitterD,
          x: originX + col * LOT_PITCH,
          z: originZ + row * LOT_PITCH,
          rotationY: Math.floor(seededUnit(seed + 19) * 4) * (Math.PI / 2),
          districtId: block.key,
          districtName: block.name,
          color: baseColor,
          accentColor: input.accentColor ?? lightenHex(block.color, 0.55),
          extensionScale: input.extensionScale,
          extensionSide: seededUnit(seed + 29) > 0.5 ? 1 : -1,
          meta: input.meta,
        })
      }

      cursorX += block.width + DISTRICT_GAP
      roadXSet.add(roundRoad(cursorX - DISTRICT_GAP / 2))
    }

    cursorZ += shelf.depth + DISTRICT_GAP
    roadZSet.add(roundRoad(cursorZ - DISTRICT_GAP / 2))
  }

  // Compute city bounds
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const d of districts) {
    minX = Math.min(minX, d.x - d.width / 2)
    maxX = Math.max(maxX, d.x + d.width / 2)
    minZ = Math.min(minZ, d.z - d.depth / 2)
    maxZ = Math.max(maxZ, d.z + d.depth / 2)
  }
  const pad = DISTRICT_GAP
  minX -= pad
  maxX += pad
  minZ -= pad
  maxZ += pad

  // Deduplicate close road lines so avenues never double up awkwardly.
  const roadXs = compactSorted(Array.from(roadXSet), ROAD_WIDTH * 1.4)
  const roadZs = compactSorted(Array.from(roadZSet), ROAD_WIDTH * 1.4)

  // Always include bounding perimeter roads.
  if (roadXs.length === 0 || roadXs[0] > minX + 1.5) roadXs.unshift(minX + ROAD_WIDTH * 0.5)
  if (roadXs[roadXs.length - 1] < maxX - 1.5) roadXs.push(maxX - ROAD_WIDTH * 0.5)
  if (roadZs.length === 0 || roadZs[0] > minZ + 1.5) roadZs.unshift(minZ + ROAD_WIDTH * 0.5)
  if (roadZs[roadZs.length - 1] < maxZ - 1.5) roadZs.push(maxZ - ROAD_WIDTH * 0.5)

  const spanX = maxX - minX
  const spanZ = maxZ - minZ
  const centerX = (minX + maxX) / 2
  const centerZ = (minZ + maxZ) / 2

  const roads: RoadSegment[] = [
    ...roadZs.map(z => ({ x: centerX, z, width: spanX, depth: ROAD_WIDTH, orientation: 'h' as const })),
    ...roadXs.map(x => ({ x, z: centerZ, width: ROAD_WIDTH, depth: spanZ, orientation: 'v' as const })),
  ]

  return {
    buildings,
    districts,
    roads,
    roadXs,
    roadZs,
    bounds: {
      minX,
      maxX,
      minZ,
      maxZ,
      width: spanX,
      depth: spanZ,
      radius: Math.hypot(spanX, spanZ) / 2,
      centerX,
      centerZ,
    },
  }
}

function buildCenterOutCoords(cols: number, rows: number, count: number): Array<[number, number]> {
  const cx = (cols - 1) / 2
  const cz = (rows - 1) / 2
  const coords: Array<[number, number, number]> = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      coords.push([c, r, (c - cx) ** 2 + (r - cz) ** 2])
    }
  }
  coords.sort((a, b) => a[2] - b[2])
  return coords.slice(0, count).map(([c, r]) => [c, r])
}

function roundRoad(v: number): number {
  return Math.round(v * 2) / 2
}

function compactSorted(values: number[], minGap: number): number[] {
  const sorted = [...values].sort((a, b) => a - b)
  const out: number[] = []
  for (const v of sorted) {
    if (out.length === 0 || v - out[out.length - 1] >= minGap) {
      out.push(v)
    } else {
      out[out.length - 1] = (out[out.length - 1] + v) / 2
    }
  }
  return out
}
