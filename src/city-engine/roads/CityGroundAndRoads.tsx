import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import type { CityBounds, DistrictZone, RoadSegment } from '../types'
import { createAsphaltTexture } from '../rendering/proceduralTextures'

interface Props {
  bounds: CityBounds
  districts: DistrictZone[]
  roads: RoadSegment[]
  showLabels: boolean
  onBackgroundClick: () => void
}

/**
 * Renders the sunlit ground plateau, subtle water horizon, instanced district pads,
 * asphalt avenue network, dashed center lines, and optional top-district floating labels.
 */
export default function CityGroundAndRoads({ bounds, districts, roads, showLabels, onBackgroundClick }: Props) {
  const asphalt = useMemo(() => createAsphaltTexture(), [])
  const padRef = useRef<THREE.InstancedMesh>(null)
  const trimRef = useRef<THREE.InstancedMesh>(null)

  useEffect(() => {
    return () => asphalt.dispose()
  }, [asphalt])

  useEffect(() => {
    const pads = padRef.current
    const trims = trimRef.current
    if (!pads || !trims || districts.length === 0) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    for (let i = 0; i < districts.length; i++) {
      const d = districts[i]
      // Main colored district pad
      dummy.position.set(d.x, 0.02, d.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(d.width, 0.08, d.depth)
      dummy.updateMatrix()
      pads.setMatrixAt(i, dummy.matrix)
      color.set(d.padColor)
      pads.setColorAt(i, color)

      // Crisp border plinth slightly wider & lower in district accent color
      dummy.position.set(d.x, -0.02, d.z)
      dummy.scale.set(d.width + 0.55, 0.08, d.depth + 0.55)
      dummy.updateMatrix()
      trims.setMatrixAt(i, dummy.matrix)
      color.set(d.color)
      trims.setColorAt(i, color)
    }

    pads.instanceMatrix.needsUpdate = true
    trims.instanceMatrix.needsUpdate = true
    if (pads.instanceColor) pads.instanceColor.needsUpdate = true
    if (trims.instanceColor) trims.instanceColor.needsUpdate = true
    pads.computeBoundingSphere()
    trims.computeBoundingSphere()
  }, [districts])

  // Cap floating HTML labels so 2,300+ building cities stay silky smooth.
  const visibleLabels = useMemo(() => {
    if (!showLabels) return []
    return [...districts]
      .sort((a, b) => b.buildingCount - a.buildingCount)
      .slice(0, 14)
  }, [districts, showLabels])

  const landW = bounds.width + 26
  const landD = bounds.depth + 26
  const waterSize = Math.max(landW, landD) * 4.5 + 320

  return (
    <group>
      {/* Distant sunlit water plane */}
      <mesh
        position={[bounds.centerX, -0.85, bounds.centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={e => {
          if (e.delta <= 6) onBackgroundClick()
        }}
      >
        <planeGeometry args={[waterSize, waterSize]} />
        <meshStandardMaterial color="#b4d9de" roughness={0.55} metalness={0.08} />
      </mesh>

      {/* City landmass plateau */}
      <mesh
        position={[bounds.centerX, -0.45, bounds.centerZ]}
        receiveShadow
        onClick={e => {
          if (e.delta <= 6) onBackgroundClick()
        }}
      >
        <boxGeometry args={[landW, 0.85, landD]} />
        <meshStandardMaterial color="#d8e5de" roughness={0.92} />
      </mesh>

      {/* District accent trim plinths */}
      {districts.length > 0 && (
        <instancedMesh key={`trim-${districts.length}`} ref={trimRef} args={[undefined, undefined, districts.length]} receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#ffffff" roughness={0.78} />
        </instancedMesh>
      )}

      {/* District tinted pads */}
      {districts.length > 0 && (
        <instancedMesh key={`pad-${districts.length}`} ref={padRef} args={[undefined, undefined, districts.length]} receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#ffffff" roughness={0.86} />
        </instancedMesh>
      )}

      {/* Asphalt road grid (vertical roads lifted slightly to prevent intersection Z-fighting) */}
      <group>
        {roads.map((road, idx) => (
          <group key={idx} position={[road.x, road.orientation === 'v' ? 0.034 : 0.03, road.z]}>
            <mesh receiveShadow>
              <boxGeometry args={[road.width, 0.04, road.depth]} />
              <meshStandardMaterial map={asphalt} color="#cfd8dc" roughness={0.88} />
            </mesh>
            {/* Subtle center stripe */}
            <mesh position={[0, 0.025, 0]}>
              <boxGeometry
                args={
                  road.orientation === 'h'
                    ? [road.width, 0.01, 0.16]
                    : [0.16, 0.01, road.depth]
                }
              />
              <meshStandardMaterial color="#e8dfb8" roughness={0.8} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Top district signs (capped for performance) */}
      {visibleLabels.map(d => (
        <Html
          key={d.id}
          position={[d.x, 0.9, d.z + d.depth / 2 + 0.4]}
          center
          distanceFactor={Math.max(55, bounds.radius * 1.1)}
          style={{ pointerEvents: 'none' }}
        >
          <div className="district-3d-label" style={{ borderColor: d.color }}>
            <span className="district-3d-dot" style={{ background: d.color }} />
            <span>{d.label}</span>
            <small>{d.buildingCount}</small>
          </div>
        </Html>
      ))}
    </group>
  )
}
