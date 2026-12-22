import type { BuildingArchetype, CityPlan, VehicleSpec } from '../../city-engine/types'
import { hashString, lightenHex, seededUnit } from '../../city-engine/buildings/buildingPalette'
import { layoutCityDistricts } from '../../city-engine/districts/layoutDistricts'
import type { BuildingInput } from '../../city-engine/districts/layoutDistricts'
import type { GitHubCityData } from '../api/githubClient'

/** Safety cap for browser rendering on mega-accounts (e.g. 250k followers). */
export const MAX_FOLLOWER_BUILDINGS = 5000

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#c9a227',
  Python: '#3572a5',
  Rust: '#b7623e',
  Go: '#00a2b8',
  Java: '#b07219',
  'C++': '#d44b78',
  C: '#555555',
  'C#': '#2f8a4b',
  Ruby: '#9e2b25',
  PHP: '#5d639b',
  Swift: '#d95b38',
  Kotlin: '#7f52ff',
  Dart: '#00a896',
  HTML: '#c95335',
  CSS: '#6a4c93',
  Shell: '#4f8a5b',
  Vue: '#3b9b74',
  Jupyter: '#d97236',
  'Jupyter Notebook': '#d97236',
  'Other / Docs': '#6a8289',
}

function languageColor(lang: string): string {
  return LANGUAGE_COLORS[lang] ?? '#4c7c85'
}

/** Maps GitHub stars to building archetype + floors (2–40). */
function starsToBuilding(stars: number, seed: number): { archetype: BuildingArchetype; floors: number } {
  const jitter = Math.floor(seededUnit(seed) * 2)
  if (stars >= 1000) {
    const extra = Math.min(14, Math.floor(Math.log10(stars / 1000 + 1) * 14))
    return { archetype: 'skyscraper', floors: Math.min(40, 26 + extra) }
  }
  if (stars >= 100) {
    const extra = Math.min(9, Math.floor((Math.log10(stars) - 2) * 9))
    return { archetype: 'tower', floors: Math.min(25, 16 + extra) }
  }
  if (stars >= 15) {
    const ratio = (stars - 15) / 85
    return { archetype: 'office', floors: Math.min(15, 9 + Math.floor(ratio * 6)) }
  }
  if (stars >= 2) {
    const ratio = (stars - 2) / 13
    return { archetype: 'residential', floors: Math.min(8, 4 + Math.floor(ratio * 4)) }
  }
  return { archetype: 'house', floors: Math.min(3, 2 + (jitter % 2)) }
}

/** Maps forks count to building extension wing scale (0 = no wing). */
function forksToExtension(forks: number): number {
  if (forks <= 0) return 0
  return Math.min(1, 0.28 + Math.log10(forks + 1) * 0.28)
}

function formatEventType(type: string): string {
  return type.replace(/Event$/, '').replace(/([a-z])([A-Z])/g, '$1 $2')
}

export interface DevCityBuildResult {
  plan: CityPlan
  followerCapApplied: boolean
  reposTruncated: boolean
  renderedFollowers: number
  totalFollowers: number
}

export function generateDevCity(data: GitHubCityData): DevCityBuildResult {
  const inputs: BuildingInput[] = []
  const langSet = new Set<string>()
  let totalStars = 0
  let totalForks = 0

  // 1. Public repositories → Buildings grouped by programming language district
  for (const repo of data.repos) {
    const lang = repo.language?.trim() || 'Other / Docs'
    langSet.add(lang)
    totalStars += repo.stargazers_count
    totalForks += repo.forks_count

    const seed = hashString(`repo-${repo.id}-${repo.name}`)
    const { archetype, floors } = starsToBuilding(repo.stargazers_count, seed)
    const color = languageColor(lang)
    const ext = forksToExtension(repo.forks_count)

    inputs.push({
      id: `repo-${repo.id}`,
      name: repo.name,
      archetype,
      floors,
      districtKey: `lang:${lang.toLowerCase()}`,
      districtName: lang,
      districtColor: color,
      accentColor: lightenHex(color, 0.45),
      extensionScale: ext,
      meta: {
        subtitle: repo.description || (repo.fork ? 'Forked repository' : 'Public repository'),
        badge: lang,
        kindLabel: 'Repository',
        url: repo.html_url,
        urlLabel: 'View on GitHub',
        details: [
          { label: 'Language', value: lang },
          { label: 'Stars', value: repo.stargazers_count.toLocaleString() },
          { label: 'Forks', value: repo.forks_count.toLocaleString() },
          { label: 'Height', value: `${floors} floors` },
          { label: 'Open issues', value: repo.open_issues_count.toLocaleString() },
          { label: 'Updated', value: new Date(repo.updated_at).toLocaleDateString() },
        ],
      },
    })
  }

  // 2. Followers → Residential buildings (first 100 real profiles, rest from total count up to safe cap)
  const totalFollowers = data.user.followers
  const targetFollowers = Math.min(totalFollowers, MAX_FOLLOWER_BUILDINGS)
  const followerCapApplied = totalFollowers > MAX_FOLLOWER_BUILDINGS
  const followerColor = '#3c8d7a'

  // Split huge follower counts into tidy neighborhood blocks so roads weave nicely between them.
  const blockSize = 240
  const followerChunks = Math.max(1, Math.ceil(targetFollowers / blockSize))

  for (let i = 0; i < targetFollowers; i++) {
    const known = data.followers[i]
    const seed = hashString(known ? `fol-${known.id}` : `fol-sim-${data.user.login}-${i}`)
    const floors = 4 + Math.floor(seededUnit(seed) * 4) // 4–7 story residential
    const chunkIdx = followerChunks > 1 ? Math.floor((i / targetFollowers) * followerChunks) : 0
    const districtName =
      followerChunks > 1 ? `Followers Quarter ${chunkIdx + 1}` : 'Followers Residences'

    if (known) {
      inputs.push({
        id: `follower-${known.id}`,
        name: `@${known.login}`,
        archetype: 'residential',
        floors,
        districtKey: `followers:${chunkIdx}`,
        districtName,
        districtColor: followerColor,
        accentColor: lightenHex(followerColor, 0.5),
        meta: {
          subtitle: 'GitHub follower',
          badge: 'Follower',
          kindLabel: 'Follower residence',
          url: known.html_url,
          urlLabel: 'Open GitHub profile',
          details: [
            { label: 'Username', value: `@${known.login}` },
            { label: 'District', value: districtName },
            { label: 'Residence height', value: `${floors} floors` },
          ],
        },
      })
    } else {
      inputs.push({
        id: `follower-slot-${i}`,
        name: `Follower #${(i + 1).toLocaleString()}`,
        archetype: 'residential',
        floors,
        districtKey: `followers:${chunkIdx}`,
        districtName,
        districtColor: followerColor,
        accentColor: lightenHex(followerColor, 0.5),
        meta: {
          subtitle: 'Generated from total follower count',
          badge: 'Follower',
          kindLabel: 'Follower residence',
          simulated: true,
          details: [
            { label: 'District', value: districtName },
            { label: 'Residence height', value: `${floors} floors` },
            { label: 'Note', value: 'First 100 follower names are fetched to respect API limits.' },
          ],
        },
      })
    }
  }

  // Fallback landmark if an account has 0 repos and 0 followers.
  if (inputs.length === 0) {
    inputs.push({
      id: `profile-${data.user.login}`,
      name: `@${data.user.login}`,
      archetype: 'house',
      floors: 2,
      districtKey: 'origin',
      districtName: 'Starter Plot',
      districtColor: '#2c7a7b',
      meta: {
        subtitle: 'GitHub profile landmark',
        badge: 'Profile',
        url: data.user.html_url,
        urlLabel: 'Open GitHub profile',
        details: [
          { label: 'Public repos', value: String(data.user.public_repos) },
          { label: 'Followers', value: String(data.user.followers) },
        ],
      },
    })
  }

  // 3. Recent public activity → Moving vehicles
  const eventColors = ['#e9bb5e', '#3178c6', '#3b9b74', '#d95b38', '#7f52ff', '#ffffff']
  const vehicleCount = Math.min(72, Math.max(4, data.events.length || 4))
  const vehicles: VehicleSpec[] = Array.from({ length: vehicleCount }, (_, i) => {
    const ev = data.events[i]
    return {
      id: ev ? `ev-${ev.id}` : `ambient-${i}`,
      label: ev ? formatEventType(ev.type) : 'Ambient traffic',
      color: eventColors[i % eventColors.length],
      summary: ev ? ev.repo.name : data.user.login,
    }
  })

  const layout = layoutCityDistricts(inputs)
  const displayName = data.user.name ? `${data.user.name} (@${data.user.login})` : `@${data.user.login}`

  return {
    plan: {
      kind: 'dev',
      title: 'Dev City',
      subtitle: `${displayName} · ${data.repos.length} repos, ${totalStars.toLocaleString()} stars, ${totalFollowers.toLocaleString()} followers`,
      buildings: layout.buildings,
      districts: layout.districts,
      roads: layout.roads,
      roadXs: layout.roadXs,
      roadZs: layout.roadZs,
      vehicles,
      bounds: layout.bounds,
      stats: [
        { label: 'Repos shown', value: data.repos.length.toLocaleString() },
        { label: 'Stars', value: totalStars.toLocaleString() },
        { label: 'Forks', value: totalForks.toLocaleString() },
        { label: 'Languages', value: langSet.size.toLocaleString() },
        { label: 'Followers', value: totalFollowers.toLocaleString() },
        { label: 'Activity cars', value: vehicles.length.toLocaleString() },
      ],
      generatedAt: data.fetchedAt,
    },
    followerCapApplied,
    reposTruncated: data.user.public_repos > data.repos.length,
    renderedFollowers: targetFollowers,
    totalFollowers,
  }
}
