import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { BuildingNode, CameraPreset, CameraTarget, CityPlan } from '../../city-engine/types'
import CityViewport, {
  computeBuildingFocusCamera,
  computePresetCamera,
} from '../../city-engine/rendering/CityViewport'
import { CAREER_CACHE_KEY, readCache, removeCache, writeCache } from '../../storage/cityCache'
import { parseLinkedInCsv } from '../import/parseLinkedInCsv'
import {
  generateCareerCityFromCount,
  generateCareerCityFromCsv,
} from '../generation/generateCareerCity'
import type { CareerCitySource } from '../generation/generateCareerCity'
import CareerInspector from './CareerInspector'

interface Props {
  onNotify: (message: string, kind?: 'success' | 'error') => void
}

export default function CareerCityView({ onNotify }: Props) {
  const [source, setSource] = useState<CareerCitySource | null>(null)
  const [plan, setPlan] = useState<CityPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [manualInput, setManualInput] = useState('2300')
  const [selected, setSelected] = useState<BuildingNode | null>(null)
  const [hovered, setHovered] = useState<BuildingNode | null>(null)
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null)
  const [showLabels, setShowLabels] = useState(true)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const fileRef = useRef<HTMLInputElement>(null)
  const camKey = useRef(0)

  // Hydrate saved Career City from IndexedDB on mount.
  useEffect(() => {
    let active = true
    readCache<CareerCitySource>(CAREER_CACHE_KEY)
      .then(cached => {
        if (!active) return
        if (cached?.mode === 'csv' && cached.connections?.length) {
          setSource(cached)
          setPlan(generateCareerCityFromCsv(cached.connections, cached.fileName ?? 'Connections.csv'))
        } else if (cached?.mode === 'manual' && cached.manualCount) {
          setSource(cached)
          setManualInput(String(cached.manualCount))
          setPlan(generateCareerCityFromCount(cached.manualCount))
        }
      })
      .catch(() => {
        /* ignore cache read error; user can re-import */
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function triggerPreset(preset: CameraPreset, nextPlan = plan) {
    if (!nextPlan) return
    camKey.current += 1
    setCameraTarget(computePresetCamera(nextPlan, preset, camKey.current))
  }

  function focusBuilding(building: BuildingNode) {
    camKey.current += 1
    setCameraTarget(computeBuildingFocusCamera(building, camKey.current))
  }

  async function handleCsvSelected(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const parsed = await parseLinkedInCsv(file)
      const nextSource: CareerCitySource = {
        mode: 'csv',
        fileName: parsed.fileName,
        connections: parsed.connections,
        importedAt: new Date().toISOString(),
      }
      const nextPlan = generateCareerCityFromCsv(parsed.connections, parsed.fileName)
      setSource(nextSource)
      setPlan(nextPlan)
      setSelected(null)
      await writeCache(CAREER_CACHE_KEY, nextSource)
      triggerPreset('overview', nextPlan)
      onNotify(
        `Generated ${nextPlan.buildings.length.toLocaleString()} buildings from ${parsed.fileName}` +
          (parsed.skippedRows ? ` (${parsed.skippedRows} empty rows skipped).` : '.'),
      )
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not parse LinkedIn CSV file.', 'error')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function applyManualCount(countValue: number) {
    const clean = Math.floor(countValue)
    if (!Number.isFinite(clean) || clean < 1) {
      onNotify('Enter a connection count of at least 1.', 'error')
      return
    }
    if (clean > 10000) {
      onNotify('Manual simulation is capped at 10,000 buildings for smooth browser rendering.', 'error')
      return
    }
    setBusy(true)
    try {
      const nextSource: CareerCitySource = {
        mode: 'manual',
        manualCount: clean,
        importedAt: new Date().toISOString(),
      }
      const nextPlan = generateCareerCityFromCount(clean)
      setSource(nextSource)
      setPlan(nextPlan)
      setSelected(null)
      await writeCache(CAREER_CACHE_KEY, nextSource)
      triggerPreset('overview', nextPlan)
      onNotify(`Generated exactly ${nextPlan.buildings.length.toLocaleString()} buildings.`)
    } catch {
      onNotify('Failed to generate Career City.', 'error')
    } finally {
      setBusy(false)
    }
  }

  function handleManualSubmit(event: FormEvent) {
    event.preventDefault()
    void applyManualCount(Number(manualInput))
  }

  async function handleClear() {
    if (!confirm('Clear your saved Career City from this browser?')) return
    await removeCache(CAREER_CACHE_KEY)
    setSource(null)
    setPlan(null)
    setSelected(null)
    onNotify('Career City cleared.')
  }

  return (
    <main className="city-page profile-city-page">
      <section className="city-header">
        <div>
          <p className="city-eyebrow">LinkedIn network</p>
          <h1>Career City</h1>
          <p>
            {plan
              ? plan.subtitle
              : 'Import your LinkedIn Connections.csv or enter a total count to generate one building per connection.'}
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
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={e => void handleCsvSelected(e.target.files?.[0])}
        />
        <button
          type="button"
          className="sim-addcar"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          {busy ? 'Building…' : 'Import LinkedIn CSV'}
        </button>

        <form className="inline-count-form" onSubmit={handleManualSubmit}>
          <label htmlFor="manual-count" className="sr-only">
            Total connection count
          </label>
          <input
            id="manual-count"
            type="number"
            min={1}
            max={10000}
            value={manualInput}
            onChange={e => setManualInput(e.target.value)}
            placeholder="e.g. 2300"
          />
          <button type="submit" disabled={busy}>
            Simulate count
          </button>
        </form>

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

      {loading ? (
        <div className="city-onboarding">
          <p>Loading saved Career City…</p>
        </div>
      ) : !plan ? (
        <section className="city-onboarding">
          <div className="onboarding-card">
            <span className="onboarding-badge">LinkedIn → 3D City</span>
            <h2>Build your professional skyline</h2>
            <p>
              Every connection generates exactly <strong>one building</strong>. Available job titles set building
              heights (1–40 floors), and districts group connections by <strong>company</strong>. All CSV processing
              stays 100% in your browser.
            </p>
            <div className="onboarding-actions">
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
              >
                Import Connections.csv
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => void applyManualCount(2300)}
              >
                Preview 2,300 connections
              </button>
            </div>
            <div className="onboarding-note">
              <strong>How to export from LinkedIn:</strong> Settings &amp; Privacy → Data privacy → Get a copy of
              your data → select <em>Connections</em> → download <code>Connections.csv</code>.
            </div>
          </div>
          <div className="onboarding-rules">
            <h3>Building generation rules</h3>
            <div className="rules-table">
              <div><strong>Student / intern</strong><span>Small house</span><small>1–3 floors</small></div>
              <div><strong>Associate / junior</strong><span>Residential</span><small>4–8 floors</small></div>
              <div><strong>Experienced pro</strong><span>Office building</span><small>9–15 floors</small></div>
              <div><strong>Manager / senior</strong><span>Commercial tower</span><small>16–25 floors</small></div>
              <div><strong>Director / founder / exec</strong><span>Skyscraper</span><small>26–40 floors</small></div>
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
              {source?.mode === 'csv'
                ? `CSV · ${plan.buildings.length.toLocaleString()} buildings`
                : `Simulated · ${plan.buildings.length.toLocaleString()} buildings`}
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

          <CareerInspector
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
