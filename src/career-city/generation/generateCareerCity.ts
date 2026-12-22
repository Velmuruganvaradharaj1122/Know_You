import type { CityPlan, VehicleSpec } from '../../city-engine/types'
import { ARCHETYPE_FOOTPRINT, DISTRICT_PALETTE, hashString, seededUnit } from '../../city-engine/buildings/buildingPalette'
import { layoutCityDistricts } from '../../city-engine/districts/layoutDistricts'
import type { BuildingInput } from '../../city-engine/districts/layoutDistricts'
import type { LinkedInConnection } from '../import/parseLinkedInCsv'
import { classifyPosition, makeTier } from './classifyRole'

export interface CareerCitySource {
  mode: 'csv' | 'manual'
  fileName?: string
  manualCount?: number
  connections?: LinkedInConnection[]
  importedAt: string
}

const MAX_NAMED_COMPANY_DISTRICTS = 26

const SIMULATED_COMPANIES = [
  'Northstar Labs',
  'Harbor Systems',
  'Apex Cloud',
  'Meridian Finance',
  'Crestline Robotics',
  'Bluewave Media',
  'Summit Health',
  'CivicWorks AI',
  'Redwood Logistics',
  'Cobalt Design',
  'Greenfield Energy',
  'Brightline Data',
  'Solstice Ventures',
  'Orbit Commerce',
  'Ironwood Security',
  'Independent',
]

function normalizeCompanyKey(company: string): string {
  return company.trim().toLowerCase().replace(/\s+/g, ' ')
}

function buildCareerVehicles(buildingCount: number): VehicleSpec[] {
  const count = Math.min(72, Math.max(8, Math.round(buildingCount / 40)))
  const colors = ['#e9bb5e', '#3b82a6', '#d46a4c', '#4e8a6b', '#f2f5f5', '#2c7a7b']
  return Array.from({ length: count }, (_, i) => ({
    id: `career-car-${i}`,
    label: `Commuter ${i + 1}`,
    color: colors[i % colors.length],
    summary: 'Network activity',
  }))
}

/**
 * Generates a Career City plan from imported LinkedIn CSV rows.
 * Guarantees 1 connection = 1 building.
 * Groups districts by Company (top named companies get dedicated labeled districts;
 * single/small companies are organized neatly into overflow neighborhood districts
 * while keeping each building's exact Company string).
 */
export function generateCareerCityFromCsv(connections: LinkedInConnection[], fileName: string): CityPlan {
  // Count occurrences per normalized company
  const counts = new Map<string, { display: string; count: number }>()
  for (const conn of connections) {
    const raw = conn.company.trim()
    if (!raw) continue
    const key = normalizeCompanyKey(raw)
    const entry = counts.get(key)
    if (entry) {
      entry.count++
    } else {
      counts.set(key, { display: raw, count: 1 })
    }
  }

  // Promote largest multi-connection companies into dedicated districts.
  const promotedKeys = new Set(
    Array.from(counts.entries())
      .filter(([, v]) => v.count >= 2)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, MAX_NAMED_COMPANY_DISTRICTS)
      .map(([k]) => k),
  )

  const colorMap = new Map<string, string>()
  let colorIdx = 0
  for (const key of promotedKeys) {
    colorMap.set(key, DISTRICT_PALETTE[colorIdx++ % DISTRICT_PALETTE.length])
  }

  // Group single/other companies into balanced overflow districts.
  const otherList: LinkedInConnection[] = []
  const inputs: BuildingInput[] = []

  const tierCounts: Record<string, number> = {
    house: 0,
    residential: 0,
    office: 0,
    tower: 0,
    skyscraper: 0,
  }

  for (const conn of connections) {
    const normCompany = normalizeCompanyKey(conn.company)
    const hasDedicated = normCompany.length > 0 && promotedKeys.has(normCompany)
    if (!hasDedicated) {
      otherList.push(conn)
      continue
    }

    const cls = classifyPosition(conn.position, conn.id)
    tierCounts[cls.archetype]++
    const displayCompany = counts.get(normCompany)!.display
    inputs.push({
      id: conn.id,
      name: conn.fullName,
      archetype: cls.archetype,
      floors: cls.floors,
      districtKey: `co:${normCompany}`,
      districtName: displayCompany,
      districtColor: colorMap.get(normCompany),
      meta: {
        subtitle: conn.position || 'Role not specified',
        badge: cls.roleTier,
        kindLabel: 'LinkedIn connection',
        url: conn.url || undefined,
        urlLabel: 'Open LinkedIn profile',
        details: [
          { label: 'Company', value: displayCompany },
          { label: 'Position', value: conn.position || 'Not listed' },
          { label: 'Role tier', value: cls.roleTier },
          { label: 'Floors', value: `${cls.floors} floors` },
          ...(conn.connectedOn ? [{ label: 'Connected on', value: conn.connectedOn }] : []),
          ...(conn.email ? [{ label: 'Email', value: conn.email }] : []),
        ],
      },
    })
  }

  // Pack overflow companies cleanly into named neighborhood blocks (Independent vs Other Companies)
  const independent = otherList.filter(c => !c.company.trim())
  const smallCompanies = otherList.filter(c => c.company.trim())

  const packOverflow = (list: LinkedInConnection[], baseKey: string, label: string, color: string) => {
    if (list.length === 0) return
    const maxPerBlock = 260
    const chunks = Math.ceil(list.length / maxPerBlock)
    for (let i = 0; i < list.length; i++) {
      const conn = list[i]
      const chunkIdx = chunks > 1 ? Math.floor((i / list.length) * chunks) : 0
      const districtName = chunks > 1 ? `${label} ${chunkIdx + 1}` : label
      const cls = classifyPosition(conn.position, conn.id)
      tierCounts[cls.archetype]++
      inputs.push({
        id: conn.id,
        name: conn.fullName,
        archetype: cls.archetype,
        floors: cls.floors,
        districtKey: `${baseKey}:${chunkIdx}`,
        districtName,
        districtColor: color,
        meta: {
          subtitle: conn.position || 'Role not specified',
          badge: cls.roleTier,
          kindLabel: 'LinkedIn connection',
          url: conn.url || undefined,
          urlLabel: 'Open LinkedIn profile',
          details: [
            { label: 'Company', value: conn.company.trim() || 'Independent / not listed' },
            { label: 'Position', value: conn.position || 'Not listed' },
            { label: 'Role tier', value: cls.roleTier },
            { label: 'Floors', value: `${cls.floors} floors` },
            ...(conn.connectedOn ? [{ label: 'Connected on', value: conn.connectedOn }] : []),
            ...(conn.email ? [{ label: 'Email', value: conn.email }] : []),
          ],
        },
      })
    }
  }

  packOverflow(smallCompanies, 'other-co', 'Partner Companies', '#5c7f8e')
  packOverflow(independent, 'independent', 'Independent', '#7c8f88')

  const layout = layoutCityDistricts(inputs)

  return {
    kind: 'career',
    title: 'Career City',
    subtitle: `${connections.length.toLocaleString()} connections from ${fileName}`,
    buildings: layout.buildings,
    districts: layout.districts,
    roads: layout.roads,
    roadXs: layout.roadXs,
    roadZs: layout.roadZs,
    vehicles: buildCareerVehicles(connections.length),
    bounds: layout.bounds,
    stats: [
      { label: 'Connections', value: connections.length.toLocaleString() },
      { label: 'Buildings', value: layout.buildings.length.toLocaleString() },
      { label: 'Company districts', value: layout.districts.length.toLocaleString() },
      { label: 'Skyscrapers', value: tierCounts.skyscraper.toLocaleString() },
    ],
    generatedAt: new Date().toISOString(),
  }
}

/**
 * Generates a simulated Career City for a manual connection count.
 * Uses realistic role weights matching the 5-tier table and exact 1:1 building count.
 */
export function generateCareerCityFromCount(rawCount: number): CityPlan {
  const count = Math.max(1, Math.min(10000, Math.round(rawCount)))
  const inputs: BuildingInput[] = []
  let skyscrapers = 0

  for (let i = 0; i < count; i++) {
    const seed = hashString(`sim-conn-${count}-${i}`)
    const r = seededUnit(seed)
    const floorUnit = seededUnit(seed + 11)

    // Realistic LinkedIn network distribution:
    // ~14% student/intern, ~24% associate/junior, ~31% experienced, ~21% manager/senior, ~10% director/founder/exec
    const archetype =
      r < 0.14
        ? 'house'
        : r < 0.38
          ? 'residential'
          : r < 0.69
            ? 'office'
            : r < 0.9
              ? 'tower'
              : 'skyscraper'
    if (archetype === 'skyscraper') skyscrapers++

    const cls = makeTier(archetype, floorUnit)
    const companyIdx = Math.floor(seededUnit(seed + 23) * SIMULATED_COMPANIES.length)
    const company = SIMULATED_COMPANIES[companyIdx]
    const districtColor = DISTRICT_PALETTE[companyIdx % DISTRICT_PALETTE.length]
    const footprint = ARCHETYPE_FOOTPRINT[cls.archetype]

    inputs.push({
      id: `sim-${i}`,
      name: `Connection #${(i + 1).toLocaleString()}`,
      archetype: cls.archetype,
      floors: cls.floors,
      districtKey: `sim-co:${companyIdx}`,
      districtName: company,
      districtColor,
      meta: {
        subtitle: `${cls.roleTier} (simulated)`,
        badge: cls.roleTier,
        kindLabel: 'Simulated connection',
        simulated: true,
        details: [
          { label: 'Company district', value: company },
          { label: 'Building type', value: footprint ? labelForArchetype(cls.archetype) : cls.roleTier },
          { label: 'Role tier', value: cls.roleTier },
          { label: 'Floors', value: `${cls.floors} floors` },
          { label: 'Source', value: 'Manual count simulation' },
        ],
      },
    })
  }

  const layout = layoutCityDistricts(inputs)

  return {
    kind: 'career',
    title: 'Career City',
    subtitle: `${count.toLocaleString()} simulated connections`,
    buildings: layout.buildings,
    districts: layout.districts,
    roads: layout.roads,
    roadXs: layout.roadXs,
    roadZs: layout.roadZs,
    vehicles: buildCareerVehicles(count),
    bounds: layout.bounds,
    stats: [
      { label: 'Connections', value: count.toLocaleString() },
      { label: 'Buildings', value: layout.buildings.length.toLocaleString() },
      { label: 'Districts', value: layout.districts.length.toLocaleString() },
      { label: 'Skyscrapers', value: skyscrapers.toLocaleString() },
    ],
    generatedAt: new Date().toISOString(),
  }
}

function labelForArchetype(arch: string): string {
  switch (arch) {
    case 'house':
      return 'Small house'
    case 'residential':
      return 'Residential building'
    case 'office':
      return 'Office building'
    case 'tower':
      return 'Commercial tower'
    case 'skyscraper':
      return 'Skyscraper'
    default:
      return arch
  }
}
