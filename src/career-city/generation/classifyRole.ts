import type { BuildingArchetype } from '../../city-engine/types'
import { hashString, seededUnit } from '../../city-engine/buildings/buildingPalette'

export interface RoleClassification {
  archetype: BuildingArchetype
  roleTier: string
  minFloors: number
  maxFloors: number
  floors: number
}

export const ROLE_TIERS: Array<{
  archetype: BuildingArchetype
  label: string
  minFloors: number
  maxFloors: number
  buildingLabel: string
}> = [
  { archetype: 'house', label: 'Student or intern', minFloors: 1, maxFloors: 3, buildingLabel: 'Small house' },
  { archetype: 'residential', label: 'Associate or junior professional', minFloors: 4, maxFloors: 8, buildingLabel: 'Residential building' },
  { archetype: 'office', label: 'Experienced professional', minFloors: 9, maxFloors: 15, buildingLabel: 'Office building' },
  { archetype: 'tower', label: 'Manager or senior professional', minFloors: 16, maxFloors: 25, buildingLabel: 'Commercial tower' },
  { archetype: 'skyscraper', label: 'Director, founder or executive', minFloors: 26, maxFloors: 40, buildingLabel: 'Skyscraper' },
]

/**
 * Classifies a LinkedIn position string into the exact 5-tier building table:
 *  - Student or intern              → Small house          (1–3 floors)
 *  - Associate or junior            → Residential building (4–8 floors)
 *  - Experienced professional       → Office building      (9–15 floors)
 *  - Manager or senior professional → Commercial tower     (16–25 floors)
 *  - Director, founder or executive → Skyscraper           (26–40 floors)
 */
export function classifyPosition(position: string, seedKey: string): RoleClassification {
  const title = position.toLowerCase().trim()
  const seed = hashString(seedKey + '|' + title)
  const unit = seededUnit(seed)

  // Check highest leadership tier first so "Senior Director" or "VP Engineering" hits Skyscraper.
  if (
    /\b(ceo|cto|cfo|coo|cmo|cio|cpo|cso|cro|chief|founder|co-founder|cofounder|president|vice president|vp|svp|evp|director|head of|partner|managing partner|executive|chairman|owner|principal)\b/.test(
      title,
    )
  ) {
    return makeTier('skyscraper', unit)
  }

  // Manager / senior / lead tier
  if (
    /\b(senior|sr\.?|manager|mgr|lead|staff|architect|team lead|tech lead|scrum master|product manager|program manager|project manager|supervisor|superintendent|engineering manager)\b/.test(
      title,
    )
  ) {
    return makeTier('tower', unit)
  }

  // Student / intern tier
  if (
    /\b(student|intern|internship|trainee|apprentice|undergraduate|graduate student|phd candidate|scholar|fellow|co-op|campus)\b/.test(
      title,
    )
  ) {
    return makeTier('house', unit)
  }

  // Associate / junior tier
  if (
    /\b(associate|junior|jr\.?|entry|graduate|assistant|coordinator|analyst|representative|specialist|executive trainee|fresher|sde-?1|swe-?1)\b/.test(
      title,
    )
  ) {
    return makeTier('residential', unit)
  }

  // Default: experienced professional (or when title is missing/ambiguous)
  if (title.length === 0) {
    // Spread blank titles slightly across residential/office for natural skyline balance.
    return unit < 0.35 ? makeTier('residential', seededUnit(seed + 17)) : makeTier('office', unit)
  }
  return makeTier('office', unit)
}

export function makeTier(archetype: BuildingArchetype, unit: number): RoleClassification {
  const tier = ROLE_TIERS.find(t => t.archetype === archetype)!
  const span = tier.maxFloors - tier.minFloors + 1
  const floors = Math.min(tier.maxFloors, tier.minFloors + Math.floor(unit * span))
  return {
    archetype,
    roleTier: tier.label,
    minFloors: tier.minFloors,
    maxFloors: tier.maxFloors,
    floors,
  }
}
