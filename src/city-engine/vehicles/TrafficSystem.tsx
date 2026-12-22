import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CityBounds, VehicleSpec } from '../types'
import { hashString, seededUnit } from '../buildings/buildingPalette'

interface Props {
  vehicles: VehicleSpec[]
  roadXs: number[]
  roadZs: number[]
  bounds: CityBounds
  paused: boolean
  speed: number
}

interface AgentState {
  axis: 'x' | 'z'
  lanePos: number
  dir: 1 | -1
  pos: number
  baseSpeed: number
  minCoord: number
  maxCoord: number
  color: string
}

/**
 * Instanced traffic system moving smoothly along the city's avenue grid.
 * Works efficiently with 10 to 120+ vehicles in just 2 draw calls (body + cabin).
 */
export default function TrafficSystem({ vehicles, roadXs, roadZs, bounds, paused, speed }: Props) {
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const cabinRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const agents = useMemo<AgentState[]>(() => {
    if (vehicles.length === 0 || (roadXs.length === 0 && roadZs.length === 0)) return []
    return vehicles.map((v, i) => {
      const seed = hashString(v.id + ':' + i)
      const useX = roadZs.length > 0 && (roadXs.length === 0 || i % 2 === 0)
      if (useX) {
        const z = roadZs[i % roadZs.length]
        const dir: 1 | -1 = seededUnit(seed + 1) > 0.5 ? 1 : -1
        const minC = bounds.minX + 1.5
        const maxC = bounds.maxX - 1.5
        return {
          axis: 'x',
          lanePos: z + dir * 0.65,
          dir,
          pos: minC + seededUnit(seed + 5) * Math.max(10, maxC - minC),
          baseSpeed: 6.5 + seededUnit(seed + 9) * 8.5,
          minCoord: minC,
          maxCoord: maxC,
          color: v.color,
        }
      }
      const x = roadXs[i % roadXs.length]
      const dir: 1 | -1 = seededUnit(seed + 2) > 0.5 ? 1 : -1
      const minC = bounds.minZ + 1.5
      const maxC = bounds.maxZ - 1.5
      return {
        axis: 'z',
        lanePos: x - dir * 0.65,
        dir,
        pos: minC + seededUnit(seed + 6) * Math.max(10, maxC - minC),
        baseSpeed: 6.5 + seededUnit(seed + 11) * 8.5,
        minCoord: minC,
        maxCoord: maxC,
        color: v.color,
      }
    })
  }, [vehicles, roadXs, roadZs, bounds])

  const positionsRef = useRef<number[]>([])

  useEffect(() => {
    positionsRef.current = agents.map(a => a.pos)
    const body = bodyRef.current
    const cabin = cabinRef.current
    if (!body || !cabin) return
    const c = new THREE.Color()
    const cabinColor = new THREE.Color('#e9f3f5')
    for (let i = 0; i < agents.length; i++) {
      c.set(agents[i].color)
      body.setColorAt(i, c)
      cabin.setColorAt(i, cabinColor)
    }
    if (body.instanceColor) body.instanceColor.needsUpdate = true
    if (cabin.instanceColor) cabin.instanceColor.needsUpdate = true
  }, [agents])

  useFrame((_, rawDelta) => {
    const body = bodyRef.current
    const cabin = cabinRef.current
    if (!body || !cabin || agents.length === 0 || positionsRef.current.length !== agents.length) return

    const dt = Math.min(rawDelta, 0.05)
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i]
      if (!paused) {
        let next = positionsRef.current[i] + a.dir * a.baseSpeed * speed * dt
        if (next > a.maxCoord) next = a.minCoord
        if (next < a.minCoord) next = a.maxCoord
        positionsRef.current[i] = next
      }
      const p = positionsRef.current[i]
      const x = a.axis === 'x' ? p : a.lanePos
      const z = a.axis === 'x' ? a.lanePos : p
      const yaw = a.axis === 'x' ? (a.dir === 1 ? 0 : Math.PI) : a.dir === 1 ? -Math.PI / 2 : Math.PI / 2

      dummy.position.set(x, 0.28, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(1.45, 0.42, 0.78)
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)

      dummy.position.set(x, 0.62, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(0.82, 0.32, 0.68)
      dummy.updateMatrix()
      cabin.setMatrixAt(i, dummy.matrix)
    }

    body.instanceMatrix.needsUpdate = true
    cabin.instanceMatrix.needsUpdate = true
  })

  if (agents.length === 0) return null

  return (
    <group>
      <instancedMesh key={`car-body-${agents.length}`} ref={bodyRef} args={[undefined, undefined, agents.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.38} metalness={0.22} />
      </instancedMesh>
      <instancedMesh key={`car-cabin-${agents.length}`} ref={cabinRef} args={[undefined, undefined, agents.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#dceef2" roughness={0.25} metalness={0.35} />
      </instancedMesh>
    </group>
  )
}
