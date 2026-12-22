import { useMemo, useState } from 'react'
import type { BuildingNode, CityPlan } from '../../city-engine/types'
import { ARCHETYPE_LABELS } from '../../city-engine/buildings/buildingPalette'
import { ROLE_TIERS } from '../generation/classifyRole'

interface Props {
  plan: CityPlan
  selected: BuildingNode | null
  onSelect: (building: BuildingNode | null) => void
  onFocusBuilding: (building: BuildingNode) => void
}

export default function CareerInspector({ plan, selected, onSelect, onFocusBuilding }: Props) {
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

  const topDistricts = useMemo(
    () => [...plan.districts].sort((a, b) => b.buildingCount - a.buildingCount).slice(0, 12),
    [plan.districts],
  )

  return (
    <aside className="city-inspector">
      <div className="inspector-heading">
        <p>Career City inspector</p>
        <h2>{selected ? selected.name : 'Explore your network'}</h2>
      </div>

      {/* Quick search across connections & companies */}
      <div className="inspector-search">
        <label className="sr-only" htmlFor="career-search">
          Search connections or companies
        </label>
        <input
          id="career-search"
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search name, role, or company…"
        />
        {query.trim() && matches.length === 0 && (
          <p className="panel-muted" style={{ marginTop: 6 }}>No matching connections.</p>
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
            <span className="city-type">{ARCHETYPE_LABELS[selected.archetype]}</span>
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
                {selected.meta.urlLabel ?? 'Open link'} ↗
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="inspector-guide">
          <p className="panel-muted">
            Click any building in the 3D city to inspect connection details. Heights reflect job title tiers;
            districts group connections by company.
          </p>
          <div className="tier-legend">
            <h3>Building rules</h3>
            {ROLE_TIERS.map(t => (
              <div key={t.archetype} className="tier-row">
                <span>{t.buildingLabel}</span>
                <small>
                  {t.minFloors}–{t.maxFloors} floors · {t.label}
                </small>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="district-list-section">
        <div className="items-head">
          <h3>
            Top company districts <span>({plan.districts.length})</span>
          </h3>
        </div>
        <div className="district-chips">
          {topDistricts.map(d => (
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
    </aside>
  )
}
