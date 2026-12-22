import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import CityScene from './scene/CityScene'
import type { Selection } from './scene/CityScene'
import type { AppData, Asset, BuildingKind, CityBuilding, CityCar } from '../storage/types'
import AssetDialog from '../showcase/AssetDialog'

const buildingKinds: BuildingKind[] = ['Home', 'Apartment', 'Office', 'Shop', 'Tower', 'Warehouse', 'Park', 'Stadium']
const plotPositions = [-16, -8, 0, 8, 16]
const carColors = ['#e7b85e', '#74b8c1', '#db817b', '#f0eee7', '#7b90bf']

interface Props {
  data: AppData
  focus?: Selection
  onUpdate: (recipe: (current: AppData) => AppData) => void
  onNotify: (message: string) => void
  onAskAbout: (name: string, id: string, category: 'Cars' | 'Buildings') => void
}

function BuildingEditor({ building, onSave, onDelete, onAsk }: { building: CityBuilding; onSave: (building: CityBuilding) => void; onDelete: () => void; onAsk: () => void }) {
  const [name, setName] = useState(building.name)
  const [description, setDescription] = useState(building.description)
  const [experience, setExperience] = useState(building.experience)
  const [technology, setTechnology] = useState(building.technology)
  function submit(event: FormEvent) { event.preventDefault(); onSave({ ...building, name: name.trim(), description: description.trim(), experience: experience.trim(), technology: technology.trim() }) }
  return <form onSubmit={submit} className="city-editor">
    <span className="city-type">{building.kind} · plot {building.plotX / 8 + 3}, {building.plotZ / 8 + 3}</span>
    <h3>Building details</h3>
    <label>Name<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
    <label>Description<textarea rows={3} maxLength={1200} value={description} onChange={event => setDescription(event.target.value)} placeholder="What happens here?" /></label>
    <label>Your experience<textarea rows={3} maxLength={1200} value={experience} onChange={event => setExperience(event.target.value)} placeholder="What have you learned or done here?" /></label>
    <label>Technology<textarea rows={3} maxLength={1200} value={technology} onChange={event => setTechnology(event.target.value)} placeholder="What technology does this place use?" /></label>
    <button type="submit" className="button primary">Save building</button>
    <div className="editor-secondary"><button type="button" onClick={onAsk}>Ask about this</button><button type="button" onClick={onDelete}>Remove building</button></div>
  </form>
}

function CarEditor({ car, onSave, onDelete, onAsk }: { car: CityCar; onSave: (car: CityCar) => void; onDelete: () => void; onAsk: () => void }) {
  const [name, setName] = useState(car.name)
  const [color, setColor] = useState(car.color)
  const [description, setDescription] = useState(car.description)
  const [experience, setExperience] = useState(car.experience)
  const [technology, setTechnology] = useState(car.technology)
  function submit(event: FormEvent) { event.preventDefault(); onSave({ ...car, name: name.trim(), color, description: description.trim(), experience: experience.trim(), technology: technology.trim() }) }
  return <form onSubmit={submit} className="city-editor">
    <span className="city-type">Moving vehicle</span><h3>Car details</h3>
    <label>Name<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
    <label>Description<textarea rows={3} maxLength={1200} value={description} onChange={event => setDescription(event.target.value)} /></label>
    <label>Your experience<textarea rows={3} maxLength={1200} value={experience} onChange={event => setExperience(event.target.value)} /></label>
    <label>Technology<textarea rows={3} maxLength={1200} value={technology} onChange={event => setTechnology(event.target.value)} /></label>
    <span className="editor-label">Color</span><div className="color-options">{carColors.map(option => <button key={option} type="button" className={color === option ? 'selected' : ''} style={{ background: option }} onClick={() => setColor(option)} aria-label={`Choose ${option} color`} />)}</div>
    <button type="submit" className="button primary">Save car</button>
    <div className="editor-secondary"><button type="button" onClick={onAsk}>Ask about this</button><button type="button" onClick={onDelete}>Remove car</button></div>
  </form>
}

export default function CitySimulator({ data, focus, onUpdate, onNotify, onAskAbout }: Props) {
  const [selection, setSelection] = useState<Selection>(null)
  const [running, setRunning] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [hour, setHour] = useState(9)
  const [assetOpen, setAssetOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)

  useEffect(() => { if (focus) setSelection(focus) }, [focus])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setHour(current => (current + .08 * speed) % 24), 1000)
    return () => window.clearInterval(timer)
  }, [running, speed])

  const selectedBuilding = selection?.type === 'building' ? data.city.buildings.find(item => item.id === selection.id) : undefined
  const selectedCar = selection?.type === 'car' ? data.city.cars.find(item => item.id === selection.id) : undefined
  const selectedPlot = selection?.type === 'plot' ? data.city.buildings.find(item => item.plotX === selection.x && item.plotZ === selection.z) : undefined
  const unplacedItems = data.assets.filter(asset => !asset.buildingId)
  const attachedItems = selectedBuilding ? data.assets.filter(asset => asset.buildingId === selectedBuilding.id) : []
  const timeLabel = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60) % 60).padStart(2, '0')}`

  function select(target: Selection) {
    if (target?.type === 'plot') {
      const occupied = data.city.buildings.find(item => item.plotX === target.x && item.plotZ === target.z)
      setSelection(occupied ? { type: 'building', id: occupied.id } : target)
    } else setSelection(target)
  }

  function addBuilding(kind: BuildingKind) {
    if (selection?.type !== 'plot') return
    const building: CityBuilding = { id: crypto.randomUUID(), plotX: selection.x, plotZ: selection.z, kind, name: kind === 'Park' ? 'New park' : `New ${kind.toLowerCase()}`, description: '', experience: '', technology: '' }
    onUpdate(current => ({ ...current, city: { ...current.city, buildings: [...current.city.buildings, building] } }))
    setSelection({ type: 'building', id: building.id }); onNotify(`${kind} placed in your city.`)
  }

  function addCar() {
    const car: CityCar = { id: crypto.randomUUID(), name: 'New car', color: carColors[data.city.cars.length % carColors.length], description: '', experience: '', technology: '' }
    onUpdate(current => ({ ...current, city: { ...current.city, cars: [...current.city.cars, car] } }))
    setSelection({ type: 'car', id: car.id }); onNotify('Car added to the road.')
  }

  function saveAsset(fields: Pick<Asset, 'title' | 'category' | 'description' | 'experience' | 'technology'>) {
    const now = new Date().toISOString()
    if (editingAsset) {
      onUpdate(current => ({ ...current, assets: current.assets.map(asset => asset.id === editingAsset.id ? { ...asset, ...fields, updatedAt: now } : asset) }))
      onNotify('Item updated.')
    } else {
      onUpdate(current => ({ ...current, assets: [...current.assets, { id: crypto.randomUUID(), ...fields, buildingId: selectedBuilding?.id, createdAt: now, updatedAt: now }] }))
      onNotify(selectedBuilding ? 'Item added to this building.' : 'Item added to inventory.')
    }
    setAssetOpen(false); setEditingAsset(null)
  }

  function deleteBuilding(building: CityBuilding) {
    if (!confirm(`Remove ${building.name} from the city? Its items will move to unplaced inventory.`)) return
    onUpdate(current => ({ ...current, city: { ...current.city, buildings: current.city.buildings.filter(item => item.id !== building.id) }, assets: current.assets.map(asset => asset.buildingId === building.id ? { ...asset, buildingId: undefined } : asset) }))
    setSelection({ type: 'plot', x: building.plotX, z: building.plotZ }); onNotify('Building removed. Its items are in inventory.')
  }

  function deleteCar(car: CityCar) {
    if (!confirm(`Remove ${car.name} from the city?`)) return
    onUpdate(current => ({ ...current, city: { ...current.city, cars: current.city.cars.filter(item => item.id !== car.id) } }))
    setSelection(null); onNotify('Car removed.')
  }

  return <main className="city-page">
    <div className="city-header"><div><p className="city-eyebrow">Your world, your knowledge</p><h1>Know You City</h1><p>Build places, watch the city move, and connect what you know to the world around you.</p></div><div className="city-summary"><span><strong>{data.city.buildings.length}</strong> {data.city.buildings.length === 1 ? 'place' : 'places'}</span><span><strong>{data.city.cars.length}</strong> {data.city.cars.length === 1 ? 'car' : 'cars'}</span><span><strong>{data.assets.length}</strong> {data.assets.length === 1 ? 'item' : 'items'}</span></div></div>
    <div className="city-simbar"><div className="sim-time"><span className="time-icon" aria-hidden="true">◷</span><div><small>City time</small><strong>{timeLabel}</strong></div></div><button className="sim-play" onClick={() => setRunning(value => !value)}>{running ? '❚❚ Pause' : '▶ Play'}</button><label className="sim-speed">Speed <select value={speed} onChange={event => setSpeed(Number(event.target.value))}><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select></label><button className="sim-addcar" onClick={addCar}>+ Add car</button><span className="sim-hint">Drag to rotate · Scroll to zoom · Click a plot</span></div>
    <div className="city-workspace"><div className="city-view"><CityScene buildings={data.city.buildings} cars={data.city.cars} selection={selection} onSelect={select} running={running} speed={speed} hour={hour} /><div className="map-badge"><span></span> Live city simulation</div><div className="city-view-note">Select any plot or object to edit it</div></div><aside className="city-inspector">
      <div className="inspector-heading"><p>City editor</p><h2>{selectedBuilding?.name ?? selectedCar?.name ?? (selection?.type === 'plot' ? 'Empty plot' : 'Choose a place')}</h2></div>
      {selection?.type === 'plot' && !selectedPlot && <div className="plot-editor"><p>This plot is ready for a new place. Choose what to build.</p><div className="building-options">{buildingKinds.map(kind => <button key={kind} onClick={() => addBuilding(kind)}><span aria-hidden="true">{kind === 'Park' ? '♣' : kind === 'Stadium' ? '◫' : kind === 'Shop' ? '▤' : kind === 'Tower' ? '▥' : kind === 'Office' ? '▥' : kind === 'Warehouse' ? '▦' : '⌂'}</span>{kind}</button>)}</div></div>}
      {selectedBuilding && <><BuildingEditor key={selectedBuilding.id} building={selectedBuilding} onSave={building => { onUpdate(current => ({ ...current, city: { ...current.city, buildings: current.city.buildings.map(item => item.id === building.id ? building : item) } })); onNotify('Building saved.') }} onDelete={() => deleteBuilding(selectedBuilding)} onAsk={() => onAskAbout(selectedBuilding.name, selectedBuilding.id, 'Buildings')} /><div className="building-items"><div className="items-head"><h3>Items here</h3><button onClick={() => { setEditingAsset(null); setAssetOpen(true) }}>+ Add item</button></div>{attachedItems.length ? attachedItems.map(asset => <div className="inventory-row" key={asset.id}><div><strong>{asset.title}</strong><small>{asset.category}</small></div><div><button onClick={() => { setEditingAsset(asset); setAssetOpen(true) }}>Edit</button><button onClick={() => onUpdate(current => ({ ...current, assets: current.assets.map(item => item.id === asset.id ? { ...item, buildingId: undefined } : item) }))}>Unplace</button></div></div>) : <p className="panel-muted">Phones and other personal items can be placed here.</p>}</div></>}
      {selectedCar && <CarEditor key={selectedCar.id} car={selectedCar} onSave={car => { onUpdate(current => ({ ...current, city: { ...current.city, cars: current.city.cars.map(item => item.id === car.id ? car : item) } })); onNotify('Car saved.') }} onDelete={() => deleteCar(selectedCar)} onAsk={() => onAskAbout(selectedCar.name, selectedCar.id, 'Cars')} />}
      {!selection && <div className="inspector-empty"><div className="inspector-symbol" aria-hidden="true">⌖</div><h3>Start with the city</h3><p>Click an empty plot to build a place. Click a building or car to add your experience and technology details.</p><button className="button primary" onClick={addCar}>Add a car</button></div>}
      <div className="plot-directory"><h3>City plots</h3><p>Choose a plot here or on the map.</p><div className="plot-grid">{plotPositions.flatMap((z, row) => plotPositions.map((x, column) => { const building = data.city.buildings.find(item => item.plotX === x && item.plotZ === z); const active = selection?.type === 'plot' && selection.x === x && selection.z === z || selection?.type === 'building' && selection.id === building?.id; return <button key={`${x}-${z}`} className={`${building ? 'filled' : ''} ${active ? 'selected' : ''}`} title={building?.name ?? `Empty plot ${column + 1}, ${row + 1}`} aria-label={building?.name ?? `Empty plot ${column + 1}, ${row + 1}`} onClick={() => select({ type: 'plot', x, z })}>{building ? '▣' : '+'}</button> }))}</div></div>
      <div className="inventory-panel"><div className="items-head"><h3>Unplaced inventory <span>{unplacedItems.length}</span></h3><button onClick={() => { setEditingAsset(null); setAssetOpen(true) }}>+ Add item</button></div>{unplacedItems.length ? unplacedItems.map(asset => <div className="inventory-row" key={asset.id}><div><strong>{asset.title}</strong><small>{asset.category}</small></div><div><button onClick={() => { setEditingAsset(asset); setAssetOpen(true) }}>Edit</button>{selectedBuilding && <button onClick={() => onUpdate(current => ({ ...current, assets: current.assets.map(item => item.id === asset.id ? { ...item, buildingId: selectedBuilding.id } : item) }))}>Place here</button>}</div></div>) : <p className="panel-muted">Items without a location will appear here.</p>}</div>
    </aside></div>
    {assetOpen && <AssetDialog asset={editingAsset} onClose={() => { setAssetOpen(false); setEditingAsset(null) }} onSave={saveAsset} />}
  </main>
}
