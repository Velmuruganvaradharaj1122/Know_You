export interface GitHubUser {
  login: string
  name: string | null
  avatar_url: string
  html_url: string
  bio: string | null
  company: string | null
  location: string | null
  public_repos: number
  followers: number
  following: number
}

export interface GitHubRepo {
  id: number
  name: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  open_issues_count: number
  fork: boolean
  updated_at: string
  topics?: string[]
}

export interface GitHubFollower {
  id: number
  login: string
  html_url: string
  avatar_url: string
}

export interface GitHubEvent {
  id: string
  type: string
  repo: { name: string }
  created_at: string
}

export interface GitHubCityData {
  user: GitHubUser
  repos: GitHubRepo[]
  followers: GitHubFollower[]
  events: GitHubEvent[]
  fetchedAt: string
  rateRemaining?: number
  rateLimit?: number
}

const API_BASE = 'https://api.github.com'

/** Extracts a GitHub username from a full URL, partial path, or plain handle. */
export function parseGitHubUsername(input: string): string | null {
  const trimmed = input.trim().replace(/^@/, '')
  if (!trimmed) return null

  try {
    if (trimmed.includes('github.com')) {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
      const url = new URL(normalized)
      const firstSeg = url.pathname.split('/').filter(Boolean)[0]
      if (!firstSeg || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(firstSeg)) return null
      return firstSeg
    }
  } catch {
    return null
  }

  return /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(trimmed) ? trimmed : null
}

function buildHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  }
  const clean = token?.trim()
  if (clean) {
    headers.Authorization = `Bearer ${clean}`
  }
  return headers
}

async function fetchJson<T>(url: string, headers: HeadersInit): Promise<{ data: T; remaining?: number; limit?: number }> {
  const res = await fetch(url, { headers })
  const remRaw = res.headers.get('x-ratelimit-remaining')
  const limRaw = res.headers.get('x-ratelimit-limit')
  const remaining = remRaw !== null ? Number(remRaw) : undefined
  const limit = limRaw !== null ? Number(limRaw) : undefined

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('GitHub user not found. Double-check the profile URL or username.')
    }
    if (res.status === 401) {
      throw new Error('GitHub rejected the access token. Leave it blank or provide a valid token.')
    }
    if (res.status === 403 || res.status === 429) {
      const resetRaw = res.headers.get('x-ratelimit-reset')
      const resetNote = resetRaw
        ? ` Resets at ${new Date(Number(resetRaw) * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
        : ''
      throw new Error(`GitHub API rate limit reached.${resetNote} Add an optional token or try again later.`)
    }
    throw new Error(`GitHub API error (${res.status}). Please try again.`)
  }

  const data = (await res.json()) as T
  return { data, remaining, limit }
}

/**
 * Fetches public profile, up to 100 repos, up to 100 follower names, and recent public events.
 * Uses only 4 API requests per refresh (60 req/hr unauthenticated limit).
 */
export async function fetchGitHubCityData(username: string, token?: string): Promise<GitHubCityData> {
  const headers = buildHeaders(token)
  const enc = encodeURIComponent(username)

  // Fetch user first to fail fast on 404/rate-limit.
  const userRes = await fetchJson<GitHubUser>(`${API_BASE}/users/${enc}`, headers)

  const [reposRes, followersRes, eventsRes] = await Promise.all([
    fetchJson<GitHubRepo[]>(`${API_BASE}/users/${enc}/repos?per_page=100&sort=updated&type=owner`, headers),
    fetchJson<GitHubFollower[]>(`${API_BASE}/users/${enc}/followers?per_page=100`, headers),
    fetchJson<GitHubEvent[]>(`${API_BASE}/users/${enc}/events/public?per_page=60`, headers).catch(() => ({
      data: [] as GitHubEvent[],
      remaining: userRes.remaining,
      limit: userRes.limit,
    })),
  ])

  return {
    user: userRes.data,
    repos: reposRes.data,
    followers: followersRes.data,
    events: eventsRes.data,
    fetchedAt: new Date().toISOString(),
    rateRemaining: eventsRes.remaining ?? followersRes.remaining ?? reposRes.remaining ?? userRes.remaining,
    rateLimit: eventsRes.limit ?? followersRes.limit ?? reposRes.limit ?? userRes.limit,
  }
}
