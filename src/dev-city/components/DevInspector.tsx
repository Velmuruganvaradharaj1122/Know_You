import { useMemo, useState } from 'react'
import type { BuildingNode, CityPlan } from '../../city-engine/types'
import { ARCHETYPE_LABELS } from '../../city-engine/buildings/buildingPalette'
import type { GitHubCityData } from '../api/githubClient'

interface Props {
  data: GitHubCityData
  plan: CityPlan
  selected: BuildingNode | null
  onSelect: (building: BuildingNode | null) => void
  onFocusBuilding: (building: BuildingNode) => void
}

export default function DevInspector({ data, plan, selected, onSelect, onFocusBuilding }: Props) {
  const [query, setQuery] = useState('')

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return plan.buildings
      .filter(
        b =>
          b.name.toLowerCase().includes(q) ||
          b.districtName.toLowerCase().includes(q) ||
          (b.meta.subtitle ?? '').toLowerCase().includes(q),
      )
      .slice(0, 24)
  }, [plan.buildings, query])

  const techDistricts = useMemo(
    () =>
      [...plan.districts]
        .filter(d => !d.id.startsWith('followers:'))
        .sort((a, b) => b.buildingCount - a.buildingCount)
        .slice(0, 12),
    [plan.districts],
  )

  return (
    <aside className="city-inspector">
      <div className="inspector-heading">
        <p>Dev City inspector</p>
        <h2>{selected ? selected.name : `@${data.user.login}`}</h2>
      </div>

      {/* Compact GitHub profile header */}
      {!selected && (
        <div className="gh-profile-card">
          <img src={data.user.avatar_url} alt={data.user.login} />
          <div>
            <strong>{data.user.name || data.user.login}</strong>
            <small>{data.user.bio || data.user.company || data.user.location || 'GitHub developer'}</small>
            <a href={data.user.html_url} target="_blank" rel="noopener noreferrer">
              github.com/{data.user.login} ↗
            </a>
          </div>
        </div>
      )}

      <div className="inspector-search">
        <label className="sr-only" htmlFor="dev-search">
          Search repositories, languages, or followers
        </label>
        <input
          id="dev-search"
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search repo, language, or @follower…"
        />
        {query.trim() && matches.length === 0 && (
          <p className="panel-muted" style={{ marginTop: 6 }}>No matching repos or followers.</p>
        )}
        {matches.length > 0 && (
          <div className="inspector-results">
            {matches.map(b => (
              <button
                key={b.id}
                type="button"
                className={selected?.id === b.id ? 'active' : ''}
                onClick={() => {
                  onSelect(b)
                  onFocusBuilding(b)
                }}
              >
                <strong>{b.name}</strong>
                <small>
                  {b.districtName} · {b.floors}f
                </small>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected ? (
        <div className="building-detail-card">
          <div className="building-detail-top">
            <span className="city-type">{selected.meta.badge || ARCHETYPE_LABELS[selected.archetype]}</span>
            <button type="button" className="text-link-btn" onClick={() => onSelect(null)}>
              Clear
            </button>
          </div>
          {selected.meta.subtitle && <p className="detail-subtitle">{selected.meta.subtitle}</p>}
          <dl className="detail-list">
            {selected.meta.details.map(item => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="detail-actions">
            <button type="button" className="button secondary" onClick={() => onFocusBuilding(selected)}>
              Focus camera
            </button>
            {selected.meta.url && (
              <a
                className="button primary"
                href={selected.meta.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {selected.meta.urlLabel ?? 'View on GitHub'} ↗
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="inspector-guide">
          <p className="panel-muted">
            Click any building to view repository or follower details. Building height grows with stars, side wings
            show forks, and moving cars represent recent public activity ({data.events.length} events in last 90 days).
          </p>
        </div>
      )}

      {techDistricts.length > 0 && (
        <div className="district-list-section">
          <div className="items-head">
            <h3>
              Language districts <span>({techDistricts.length})</span>
            </h3>
          </div>
          <div className="district-chips">
            {techDistricts.map(d => (
              <button
                key={d.id}
                type="button"
                className="district-chip"
                onClick={() => {
                  const anchor = plan.buildings.find(b => b.districtId === d.id)
                  if (anchor) {
                    onSelect(anchor)
                    onFocusBuilding(anchor)
                  }
                }}
              >
                <span className="district-dot" style={{ background: d.color }} />
                <span className="district-name">{d.name}</span>
                <small>{d.buildingCount}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="district-list-section">
        <div className="items-head">
          <h3>Data snapshot</h3>
        </div>
        <p className="panel-muted">
          Cached {new Date(data.fetchedAt).toLocaleString()}
          {data.rateRemaining !== undefined && data.rateLimit !== undefined
            ? ` · API quota ${data.rateRemaining}/${data.rateLimit}`
            : ''}
        </p>
      </div>
    </aside>
  )
}
