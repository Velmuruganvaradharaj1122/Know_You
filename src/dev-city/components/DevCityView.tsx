import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { BuildingNode, CameraPreset, CameraTarget } from '../../city-engine/types'
import CityViewport, {
  computeBuildingFocusCamera,
  computePresetCamera,
} from '../../city-engine/rendering/CityViewport'
import { DEV_CACHE_KEY, readCache, removeCache, writeCache } from '../../storage/cityCache'
import { fetchGitHubCityData, parseGitHubUsername } from '../api/githubClient'
import type { GitHubCityData } from '../api/githubClient'
import { generateDevCity, MAX_FOLLOWER_BUILDINGS } from '../generation/generateDevCity'
import type { DevCityBuildResult } from '../generation/generateDevCity'
import DevInspector from './DevInspector'

interface Props {
  onNotify: (message: string, kind?: 'success' | 'error') => void
}

export default function DevCityView({ onNotify }: Props) {
  const [ghData, setGhData] = useState<GitHubCityData | null>(null)
  const [built, setBuilt] = useState<DevCityBuildResult | null>(null)
  const [profileUrl, setProfileUrl] = useState('')
  const [token, setToken] = useState('') // session-memory only, never persisted
  const [showToken, setShowToken] = useState(false)
  const [loading, setLoading] = useState(true)
  const [fetching, setFetching] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<BuildingNode | null>(null)
  const [hovered, setHovered] = useState<BuildingNode | null>(null)
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null)
  const [showLabels, setShowLabels] = useState(true)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const camKey = useRef(0)

  // Hydrate cached Dev City from IndexedDB on mount.
  useEffect(() => {
    let active = true
    readCache<GitHubCityData>(DEV_CACHE_KEY)
      .then(cached => {
        if (!active || !cached?.user) return
        setGhData(cached)
        setProfileUrl(cached.user.html_url)
        setBuilt(generateDevCity(cached))
      })
      .catch(() => {
        /* ignore cache read error */
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function triggerPreset(preset: CameraPreset, nextBuilt = built) {
    if (!nextBuilt) return
    camKey.current += 1
    setCameraTarget(computePresetCamera(nextBuilt.plan, preset, camKey.current))
  }

  function focusBuilding(building: BuildingNode) {
    camKey.current += 1
    setCameraTarget(computeBuildingFocusCamera(building, camKey.current))
  }

  async function loadProfile(rawInput: string) {
    const username = parseGitHubUsername(rawInput)
    if (!username) {
      setError('Enter a valid GitHub profile URL (e.g. https://github.com/octocat) or username.')
      return
    }
    setError('')
    setFetching(true)
    try {
      const fresh = await fetchGitHubCityData(username, token)
      const nextBuilt = generateDevCity(fresh)
      setGhData(fresh)
      setBuilt(nextBuilt)
      setProfileUrl(fresh.user.html_url)
      setSelected(null)
      await writeCache(DEV_CACHE_KEY, fresh)
      triggerPreset('overview', nextBuilt)
      onNotify(`Built Dev City for @${fresh.user.login} (${nextBuilt.plan.buildings.length.toLocaleString()} buildings).`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch GitHub data.'
      setError(message)
      onNotify(message, 'error')
    } finally {
      setFetching(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void loadProfile(profileUrl)
  }

  async function handleClear() {
    if (!confirm('Clear your saved Dev City from this browser?')) return
    await removeCache(DEV_CACHE_KEY)
    setGhData(null)
    setBuilt(null)
    setSelected(null)
    setError('')
    onNotify('Dev City cleared.')
  }

  const plan = built?.plan ?? null

  return (
    <main className="city-page profile-city-page">
      <section className="city-header">
        <div>
          <p className="city-eyebrow">GitHub activity</p>
          <h1>Dev City</h1>
          <p>
            {plan
              ? plan.subtitle
              : 'Enter a GitHub profile URL to turn repositories, stars, forks, followers, and activity into a 3D city.'}
          </p>
        </div>
        {plan && (
          <div className="city-summary">
            {plan.stats.map(s => (
              <span key={s.label}>
                <strong>{s.value}</strong> {s.label}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="city-simbar profile-city-bar">
        <form className="inline-url-form" onSubmit={handleSubmit}>
          <label htmlFor="github-url" className="sr-only">
            GitHub profile URL or username
          </label>
          <input
            id="github-url"
            type="text"
            value={profileUrl}
            onChange={e => setProfileUrl(e.target.value)}
            placeholder="https://github.com/username"
          />
          <button type="submit" className="sim-addcar" disabled={fetching}>
            {fetching ? 'Fetching…' : ghData ? 'Refresh city' : 'Generate city'}
          </button>
        </form>

        <button type="button" onClick={() => setShowToken(v => !v)}>
          {showToken ? 'Hide token' : 'Optional token'}
        </button>

        {showToken && (
          <input
            type="password"
            className="inline-token-input"
            value={token}
            onChange={e => setToken(e.target.value)}
            placeholder="ghp_… (memory only)"
            aria-label="Optional GitHub personal access token"
          />
        )}

        {plan && (
          <>
            <div className="bar-divider" />
            <div className="camera-presets">
              <button type="button" onClick={() => triggerPreset('overview')}>Overview</button>
              <button type="button" onClick={() => triggerPreset('skyline')}>Skyline</button>
              <button type="button" onClick={() => triggerPreset('top')}>Top</button>
            </div>
            <button type="button" onClick={() => setShowLabels(v => !v)}>
              {showLabels ? 'Hide labels' : 'Show labels'}
            </button>
            <button type="button" onClick={() => setPaused(v => !v)}>
              {paused ? 'Play traffic' : 'Pause traffic'}
            </button>
            <label className="sim-speed">
              Speed
              <select value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={2}>2×</option>
              </select>
            </label>
            <button type="button" className="danger-ghost" onClick={() => void handleClear()}>
              Clear
            </button>
          </>
        )}
      </section>

      {(error || built?.followerCapApplied || built?.reposTruncated) && (
        <div className="city-banner-row">
          {error && <div className="city-banner error">{error}</div>}
          {built?.reposTruncated && ghData && (
            <div className="city-banner info">
              Showing the 100 most recently updated public repositories out of {ghData.user.public_repos.toLocaleString()}.
            </div>
          )}
          {built?.followerCapApplied && (
            <div className="city-banner info">
              Follower residential buildings capped at {MAX_FOLLOWER_BUILDINGS.toLocaleString()} out of{' '}
              {built.totalFollowers.toLocaleString()} to keep 3D rendering responsive.
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="city-onboarding">
          <p>Loading cached Dev City…</p>
        </div>
      ) : !plan || !ghData ? (
        <section className="city-onboarding">
          <div className="onboarding-card">
            <span className="onboarding-badge">GitHub → 3D City</span>
            <h2>Visualize your code ecosystem</h2>
            <p>
              Public repositories become buildings colored by <strong>programming language</strong>. Stars lift
              building height, forks add architectural <strong>side extensions</strong>, followers populate residential
              quarters, and recent public events drive city traffic.
            </p>
            <div className="onboarding-actions">
              <button
                type="button"
                className="button primary"
                disabled={fetching}
                onClick={() => void loadProfile('https://github.com/octocat')}
              >
                Try @octocat
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={fetching}
                onClick={() => void loadProfile('https://github.com/sindresorhus')}
              >
                Try @sindresorhus
              </button>
            </div>
            <div className="onboarding-note">
              Data is fetched directly from the public GitHub REST API and cached in your browser&apos;s IndexedDB. An
              optional token increases the 60 req/hr limit and stays strictly in memory.
            </div>
          </div>
          <div className="onboarding-rules">
            <h3>GitHub city mapping</h3>
            <div className="rules-table">
              <div><strong>Public repos</strong><span>Buildings</span><small>Up to 100 recent</small></div>
              <div><strong>Repo stars</strong><span>Building height</span><small>Logarithmic 2–40f</small></div>
              <div><strong>Forks</strong><span>Side extensions</span><small>Annex wings</small></div>
              <div><strong>Languages</strong><span>Tech districts</span><small>Color-coded pads</small></div>
              <div><strong>Followers</strong><span>Residences</span><small>100 names + count</small></div>
              <div><strong>Public events</strong><span>Moving cars</span><small>Last 90 days</small></div>
            </div>
          </div>
        </section>
      ) : (
        <section className="city-workspace">
          <div className="city-view">
            <CityViewport
              plan={plan}
              selectedId={selected?.id ?? null}
              hoveredId={hovered?.id ?? null}
              cameraTarget={cameraTarget}
              showLabels={showLabels}
              paused={paused}
              speed={speed}
              onSelect={setSelected}
              onHover={setHovered}
            />
            <div className="map-badge">
              <span />
              @{ghData.user.login} · {plan.buildings.length.toLocaleString()} buildings
            </div>
            {hovered && (
              <div className="hover-tooltip">
                <strong>{hovered.name}</strong>
                <span>
                  {hovered.districtName} · {hovered.floors} floors
                </span>
              </div>
            )}
            <div className="city-view-note">Drag to rotate · Scroll to zoom · Click a building to inspect</div>
          </div>

          <DevInspector
            data={ghData}
            plan={plan}
            selected={selected}
            onSelect={setSelected}
            onFocusBuilding={focusBuilding}
          />
        </section>
      )}
    </main>
  )
}
