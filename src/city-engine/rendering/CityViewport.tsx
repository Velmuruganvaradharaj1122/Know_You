import { Component, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { BuildingNode, CameraPreset, CameraTarget, CityPlan } from '../types'
import InstancedBuildings from '../buildings/InstancedBuildings'
import CityGroundAndRoads from '../roads/CityGroundAndRoads'
import TrafficSystem from '../vehicles/TrafficSystem'

interface Props {
  plan: CityPlan
  selectedId: string | null
  hoveredId: string | null
  cameraTarget: CameraTarget | null
  showLabels: boolean
  paused: boolean
  speed: number
  onSelect: (building: BuildingNode | null) => void
  onHover: (building: BuildingNode | null) => void
}

export function computePresetCamera(plan: CityPlan, preset: CameraPreset, key: number): CameraTarget {
  const { centerX, centerZ, radius } = plan.bounds
  const r = Math.max(38, radius)
  switch (preset) {
    case 'skyline':
      return {
        position: [centerX + r * 0.92, Math.max(18, r * 0.28), centerZ + r * 0.95],
        target: [centerX, 6, centerZ],
        key,
      }
    case 'street':
      return {
        position: [centerX + r * 0.34, 14, centerZ + r * 0.42],
        target: [centerX, 4, centerZ],
        key,
      }
    case 'top':
      return {
        position: [centerX, r * 1.65, centerZ + 0.01],
        target: [centerX, 0, centerZ],
        key,
      }
    case 'overview':
    default:
      return {
        position: [centerX + r * 0.98, r * 0.72, centerZ + r * 1.05],
        target: [centerX, 2, centerZ],
        key,
      }
  }
}

export function computeBuildingFocusCamera(building: BuildingNode, key: number): CameraTarget {
  const dist = Math.max(16, building.height * 1.25 + 10)
  return {
    position: [building.x + dist * 0.78, Math.max(9, building.height * 0.9 + 5), building.z + dist * 0.82],
    target: [building.x, Math.max(2, building.height * 0.45), building.z],
    key,
  }
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="city-fallback">
          <div>
            <h3>3D view unavailable</h3>
            <p>WebGL could not initialize in this browser. Your city data is still safe and searchable.</p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function CameraRig({ cameraTarget, far }: { cameraTarget: CameraTarget | null; far: number }) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const goalPos = useRef<THREE.Vector3 | null>(null)
  const goalTarget = useRef<THREE.Vector3 | null>(null)
  const lastKey = useRef<number>(-1)

  useEffect(() => {
    if (!cameraTarget || cameraTarget.key === lastKey.current) return
    lastKey.current = cameraTarget.key
    goalPos.current = new THREE.Vector3(...cameraTarget.position)
    goalTarget.current = new THREE.Vector3(...cameraTarget.target)
  }, [cameraTarget])

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current
    if (!controls || !goalPos.current || !goalTarget.current) return
    const alpha = 1 - Math.exp(-Math.min(rawDelta, 0.05) * 6.5)
    camera.position.lerp(goalPos.current, alpha)
    controls.target.lerp(goalTarget.current, alpha)
    controls.update()
    if (
      camera.position.distanceTo(goalPos.current) < 0.25 &&
      controls.target.distanceTo(goalTarget.current) < 0.25
    ) {
      goalPos.current = null
      goalTarget.current = null
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.485}
      minDistance={8}
      maxDistance={Math.max(220, far * 0.6)}
      onStart={() => {
        // Yield immediately when the user drags or scrolls.
        goalPos.current = null
        goalTarget.current = null
      }}
    />
  )
}

export default function CityViewport({
  plan,
  selectedId,
  hoveredId,
  cameraTarget,
  showLabels,
  paused,
  speed,
  onSelect,
  onHover,
}: Props) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onSelect(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onSelect])

  const r = Math.max(40, plan.bounds.radius)
  const far = Math.max(850, r * 9)
  const initialPos: [number, number, number] = [
    plan.bounds.centerX + r * 0.98,
    r * 0.72,
    plan.bounds.centerZ + r * 1.05,
  ]

  return (
    <SceneErrorBoundary>
      <Canvas
        className="city-canvas"
        shadows
        dpr={[1, 2]}
        camera={{ position: initialPos, fov: 44, near: 0.5, far }}
        onPointerMissed={() => onSelect(null)}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#cde6ea']} />
        <fog attach="fog" args={['#d5ebee', r * 2.2, far * 0.78]} />

        <hemisphereLight args={['#f5fcff', '#8fb1a8', 0.95]} />
        <directionalLight
          position={[plan.bounds.centerX + r * 0.7, r * 1.1, plan.bounds.centerZ + r * 0.5]}
          intensity={1.35}
          color="#fff6e3"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-r * 1.1}
          shadow-camera-right={r * 1.1}
          shadow-camera-top={r * 1.1}
          shadow-camera-bottom={-r * 1.1}
          shadow-camera-near={1}
          shadow-camera-far={r * 4}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[plan.bounds.centerX - r * 0.8, r * 0.5, plan.bounds.centerZ - r * 0.6]}
          intensity={0.35}
          color="#b7dbe6"
        />

        <CityGroundAndRoads
          bounds={plan.bounds}
          districts={plan.districts}
          roads={plan.roads}
          showLabels={showLabels}
          onBackgroundClick={() => onSelect(null)}
        />

        <InstancedBuildings
          buildings={plan.buildings}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={onSelect}
          onHover={onHover}
        />

        <TrafficSystem
          vehicles={plan.vehicles}
          roadXs={plan.roadXs}
          roadZs={plan.roadZs}
          bounds={plan.bounds}
          paused={paused}
          speed={speed}
        />

        <CameraRig cameraTarget={cameraTarget} far={far} />
      </Canvas>
    </SceneErrorBoundary>
  )
}
