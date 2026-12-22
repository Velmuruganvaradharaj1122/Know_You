import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import type { BuildingArchetype, BuildingNode } from '../types'
import { createFacadeTexture } from '../rendering/proceduralTextures'

interface Props {
  buildings: BuildingNode[]
  selectedId: string | null
  hoveredId: string | null
  onSelect: (building: BuildingNode | null) => void
  onHover: (building: BuildingNode | null) => void
}

const ARCHETYPES: BuildingArchetype[] = ['house', 'residential', 'office', 'tower', 'skyscraper']

const SELECTED_COLOR = new THREE.Color('#f2b84b')
const HOVER_TINT = new THREE.Color('#fff2cc')

/**
 * High-performance instanced building renderer.
 * Renders 2,300–10,000+ buildings in a handful of draw calls using THREE.InstancedMesh,
 * while preserving accurate per-building click & hover picking via instanceId.
 */
export default function InstancedBuildings({ buildings, selectedId, hoveredId, onSelect, onHover }: Props) {
  const facadeTexture = useMemo(() => createFacadeTexture(), [])

  // Shared unit geometries (disposed cleanly on unmount)
  const geometries = useMemo(() => {
    const body = new THREE.BoxGeometry(1, 1, 1)
    body.translate(0, 0.5, 0) // origin at ground level

    // 4-sided pitched roof for small houses
    const roof = new THREE.ConeGeometry(0.76, 0.62, 4)
    roof.rotateY(Math.PI / 4)
    roof.translate(0, 0.31, 0)

    // Flat architectural cap / penthouse crown
    const cap = new THREE.BoxGeometry(1, 1, 1)
    cap.translate(0, 0.5, 0)

    // Spire for skyscrapers
    const spire = new THREE.CylinderGeometry(0.03, 0.11, 1, 6)
    spire.translate(0, 0.5, 0)

    // Annex / extension wing (used for GitHub forks)
    const ext = new THREE.BoxGeometry(1, 1, 1)
    ext.translate(0, 0.5, 0)

    return { body, roof, cap, spire, ext }
  }, [])

  useEffect(() => {
    return () => {
      facadeTexture.dispose()
      geometries.body.dispose()
      geometries.roof.dispose()
      geometries.cap.dispose()
      geometries.spire.dispose()
      geometries.ext.dispose()
    }
  }, [facadeTexture, geometries])

  // Partition buildings by archetype for crisp visual silhouettes.
  const buckets = useMemo(() => {
    const map: Record<BuildingArchetype, BuildingNode[]> = {
      house: [],
      residential: [],
      office: [],
      tower: [],
      skyscraper: [],
    }
    for (const b of buildings) {
      map[b.archetype].push(b)
    }
    return map
  }, [buildings])

  const extensions = useMemo(
    () => buildings.filter(b => (b.extensionScale ?? 0) > 0),
    [buildings],
  )

  const selectedBuilding = useMemo(
    () => (selectedId ? buildings.find(b => b.id === selectedId) ?? null : null),
    [buildings, selectedId],
  )

  return (
    <group>
      {ARCHETYPES.map(archetype => {
        const list = buckets[archetype]
        if (list.length === 0) return null
        return (
          <ArchetypeGroup
            key={archetype}
            archetype={archetype}
            buildings={list}
            facadeTexture={facadeTexture}
            geometries={geometries}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={onSelect}
            onHover={onHover}
          />
        )
      })}

      {extensions.length > 0 && (
        <ExtensionGroup
          buildings={extensions}
          geometry={geometries.ext}
          facadeTexture={facadeTexture}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      )}

      {selectedBuilding && <SelectionMarker building={selectedBuilding} />}
    </group>
  )
}

interface ArchetypeGroupProps {
  archetype: BuildingArchetype
  buildings: BuildingNode[]
  facadeTexture: THREE.CanvasTexture
  geometries: {
    body: THREE.BoxGeometry
    roof: THREE.ConeGeometry
    cap: THREE.BoxGeometry
    spire: THREE.CylinderGeometry
  }
  selectedId: string | null
  hoveredId: string | null
  onSelect: (building: BuildingNode | null) => void
  onHover: (building: BuildingNode | null) => void
}

function ArchetypeGroup({
  archetype,
  buildings,
  facadeTexture,
  geometries,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: ArchetypeGroupProps) {
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.InstancedMesh>(null)
  const capRef = useRef<THREE.InstancedMesh>(null)
  const spireRef = useRef<THREE.InstancedMesh>(null)
  const paintedForRef = useRef<BuildingNode[] | null>(null)
  const prevHighlightRef = useRef<{ selectedId: string | null; hoveredId: string | null }>({
    selectedId: null,
    hoveredId: null,
  })
  const latestIdsRef = useRef({ selectedId, hoveredId })
  latestIdsRef.current = { selectedId, hoveredId }

  const idToIndex = useMemo(() => {
    const map = new Map<string, number>()
    for (let i = 0; i < buildings.length; i++) map.set(buildings[i].id, i)
    return map
  }, [buildings])

  function paintOne(index: number, selId: string | null, hovId: string | null, temp: THREE.Color) {
    const b = buildings[index]
    const body = bodyRef.current
    if (!body || !b) return
    if (b.id === selId) temp.copy(SELECTED_COLOR)
    else if (b.id === hovId) temp.set(b.color).lerp(HOVER_TINT, 0.45)
    else temp.set(b.color)
    body.setColorAt(index, temp)

    if (roofRef.current) {
      temp.set(b.id === selId ? '#f2b84b' : '#b8684c')
      roofRef.current.setColorAt(index, temp)
    }
    if (capRef.current) {
      temp.set(b.id === selId ? '#f9d988' : b.accentColor)
      capRef.current.setColorAt(index, temp)
    }
    if (spireRef.current) {
      temp.set(b.id === selId ? '#ffe399' : '#dce8ec')
      spireRef.current.setColorAt(index, temp)
    }
  }

  function flushColors() {
    if (bodyRef.current?.instanceColor) bodyRef.current.instanceColor.needsUpdate = true
    if (roofRef.current?.instanceColor) roofRef.current.instanceColor.needsUpdate = true
    if (capRef.current?.instanceColor) capRef.current.instanceColor.needsUpdate = true
    if (spireRef.current?.instanceColor) spireRef.current.instanceColor.needsUpdate = true
  }

  // Apply instance transforms and initial colors once per building list change.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const dummy = new THREE.Object3D()
    const temp = new THREE.Color()
    const { selectedId: selId, hoveredId: hovId } = latestIdsRef.current

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]
      dummy.position.set(b.x, 0, b.z)
      dummy.rotation.set(0, b.rotationY, 0)
      dummy.scale.set(b.width, b.height, b.depth)
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)

      if (roofRef.current) {
        dummy.position.set(b.x, b.height, b.z)
        dummy.rotation.set(0, b.rotationY, 0)
        dummy.scale.set(b.width * 1.08, 1.35, b.depth * 1.08)
        dummy.updateMatrix()
        roofRef.current.setMatrixAt(i, dummy.matrix)
      }

      if (capRef.current) {
        const capH = archetype === 'skyscraper' ? 1.55 : archetype === 'tower' ? 1.15 : 0.45
        const capFactor = archetype === 'skyscraper' ? 0.66 : archetype === 'tower' ? 0.72 : 0.88
        dummy.position.set(b.x, b.height, b.z)
        dummy.rotation.set(0, b.rotationY, 0)
        dummy.scale.set(b.width * capFactor, capH, b.depth * capFactor)
        dummy.updateMatrix()
        capRef.current.setMatrixAt(i, dummy.matrix)
      }

      if (spireRef.current) {
        const spireH = 2.6 + (b.floors - 24) * 0.14
        dummy.position.set(b.x, b.height + 1.55, b.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, Math.max(2.0, spireH), 1)
        dummy.updateMatrix()
        spireRef.current.setMatrixAt(i, dummy.matrix)
      }

      paintOne(i, selId, hovId, temp)
    }

    body.instanceMatrix.needsUpdate = true
    body.computeBoundingSphere()

    if (roofRef.current) {
      roofRef.current.instanceMatrix.needsUpdate = true
      roofRef.current.computeBoundingSphere()
    }
    if (capRef.current) {
      capRef.current.instanceMatrix.needsUpdate = true
      capRef.current.computeBoundingSphere()
    }
    if (spireRef.current) {
      spireRef.current.instanceMatrix.needsUpdate = true
      spireRef.current.computeBoundingSphere()
    }
    flushColors()
    paintedForRef.current = buildings
    prevHighlightRef.current = { selectedId: selId, hoveredId: hovId }
  }, [buildings, archetype])

  // O(1) color updates on hover or selection change (touches only old & new indices).
  useEffect(() => {
    if (paintedForRef.current !== buildings) return
    const prev = prevHighlightRef.current
    const dirtyIds = new Set<string>()
    if (prev.selectedId !== selectedId) {
      if (prev.selectedId) dirtyIds.add(prev.selectedId)
      if (selectedId) dirtyIds.add(selectedId)
    }
    if (prev.hoveredId !== hoveredId) {
      if (prev.hoveredId) dirtyIds.add(prev.hoveredId)
      if (hoveredId) dirtyIds.add(hoveredId)
    }
    prevHighlightRef.current = { selectedId, hoveredId }
    if (dirtyIds.size === 0) return

    const temp = new THREE.Color()
    let touched = false
    for (const id of dirtyIds) {
      const idx = idToIndex.get(id)
      if (idx !== undefined) {
        paintOne(idx, selectedId, hoveredId, temp)
        touched = true
      }
    }
    if (touched) flushColors()
  }, [buildings, idToIndex, selectedId, hoveredId])

  function handleClick(e: ThreeEvent<MouseEvent>) {
    if (e.delta > 6) return // ignore drag-orbit release
    e.stopPropagation()
    if (e.instanceId === undefined) return
    const hit = buildings[e.instanceId]
    if (hit) onSelect(hit)
  }

  function handlePointerMove(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation()
    if (e.instanceId === undefined) return
    const hit = buildings[e.instanceId]
    if (hit && hit.id !== hoveredId) onHover(hit)
  }

  function handlePointerOut() {
    onHover(null)
  }

  // Use window texture on multi-story buildings; solid clean plaster on houses.
  const useFacade = archetype !== 'house'
  const roughness = archetype === 'skyscraper' ? 0.3 : archetype === 'tower' ? 0.38 : 0.62
  const metalness = archetype === 'skyscraper' ? 0.28 : archetype === 'tower' ? 0.18 : 0.05

  return (
    <group>
      <instancedMesh
        key={`body-${buildings.length}`}
        ref={bodyRef}
        args={[geometries.body, undefined, buildings.length]}
        castShadow={buildings.length <= 2800}
        receiveShadow
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        <meshStandardMaterial
          color="#ffffff"
          map={useFacade ? facadeTexture : null}
          roughness={roughness}
          metalness={metalness}
        />
      </instancedMesh>

      {archetype === 'house' && (
        <instancedMesh
          key={`roof-${buildings.length}`}
          ref={roofRef}
          args={[geometries.roof, undefined, buildings.length]}
          receiveShadow
          onClick={handleClick}
        >
          <meshStandardMaterial color="#ffffff" roughness={0.82} metalness={0.05} />
        </instancedMesh>
      )}

      {archetype !== 'house' && (
        <instancedMesh
          key={`cap-${buildings.length}`}
          ref={capRef}
          args={[geometries.cap, undefined, buildings.length]}
          receiveShadow
          onClick={handleClick}
        >
          <meshStandardMaterial color="#ffffff" roughness={0.48} metalness={0.14} />
        </instancedMesh>
      )}

      {archetype === 'skyscraper' && (
        <instancedMesh
          key={`spire-${buildings.length}`}
          ref={spireRef}
          args={[geometries.spire, undefined, buildings.length]}
          onClick={handleClick}
        >
          <meshStandardMaterial color="#ffffff" roughness={0.28} metalness={0.55} />
        </instancedMesh>
      )}
    </group>
  )
}

function ExtensionGroup({
  buildings,
  geometry,
  facadeTexture,
  selectedId,
  onSelect,
}: {
  buildings: BuildingNode[]
  geometry: THREE.BoxGeometry
  facadeTexture: THREE.CanvasTexture
  selectedId: string | null
  onSelect: (building: BuildingNode | null) => void
}) {
  const ref = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]
      const scale = Math.min(1, Math.max(0.28, b.extensionScale ?? 0.4))
      const wingW = b.width * (0.42 + scale * 0.25)
      const wingD = b.depth * 0.58
      const wingH = Math.max(1.1, b.height * (0.36 + scale * 0.34))
      const side = b.extensionSide ?? 1
      const offsetLocalX = side * (b.width * 0.5 + wingW * 0.44)
      const cos = Math.cos(b.rotationY)
      const sin = Math.sin(b.rotationY)

      dummy.position.set(b.x + offsetLocalX * cos, 0, b.z - offsetLocalX * sin)
      dummy.rotation.set(0, b.rotationY, 0)
      dummy.scale.set(wingW, wingH, wingD)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)

      color.set(b.id === selectedId ? '#f2b84b' : b.accentColor)
      mesh.setColorAt(i, color)
    }

    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [buildings, selectedId])

  return (
    <instancedMesh
      key={`ext-${buildings.length}`}
      ref={ref}
      args={[geometry, undefined, buildings.length]}
      receiveShadow
      onClick={e => {
        if (e.delta > 6) return
        e.stopPropagation()
        if (e.instanceId === undefined) return
        const hit = buildings[e.instanceId]
        if (hit) onSelect(hit)
      }}
    >
      <meshStandardMaterial color="#ffffff" map={facadeTexture} roughness={0.5} metalness={0.1} />
    </instancedMesh>
  )
}

function SelectionMarker({ building }: { building: BuildingNode }) {
  const outer = Math.max(building.width, building.depth) * 0.85
  const inner = Math.max(0.4, outer - 0.42)
  return (
    <group position={[building.x, 0.08, building.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[inner, outer, 32]} />
        <meshBasicMaterial color="#e9bb5e" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, building.height + 3.8, 0]}>
        <octahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#f2b84b" emissive="#d8921f" emissiveIntensity={0.45} roughness={0.2} />
      </mesh>
    </group>
  )
}
