import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { Group } from 'three'
import type { CityBuilding, CityCar } from '../../storage/types'
import CityBuildingModel from './CityBuildingModel'
import CityLandscape from './CityLandscape'

export type Selection = { type: 'plot'; x: number; z: number } | { type: 'building'; id: string } | { type: 'car'; id: string } | null

const plots = [-16, -8, 0, 8, 16]
const roads = [-20, -12, -4, 4, 12, 20]

function MovingCar({ car, index, running, speed, selected, onSelect }: { car: CityCar; index: number; running: boolean; speed: number; selected: boolean; onSelect: () => void }) {
  const group = useRef<Group>(null)
  const elapsed = useRef(index * 8.5)
  useFrame((_, delta) => {
    if (!group.current) return
    if (running) elapsed.current += Math.min(delta, .08) * speed * 3.2
    const distance = elapsed.current % 160
    if (distance < 40) { group.current.position.set(-20 + distance, .53, -20); group.current.rotation.y = 0 }
    else if (distance < 80) { group.current.position.set(20, .53, -20 + distance - 40); group.current.rotation.y = -Math.PI / 2 }
    else if (distance < 120) { group.current.position.set(20 - (distance - 80), .53, 20); group.current.rotation.y = Math.PI }
    else { group.current.position.set(-20, .53, 20 - (distance - 120)); group.current.rotation.y = Math.PI / 2 }
  })
  return <group ref={group} onClick={event => { event.stopPropagation(); onSelect() }}>
    {selected && <mesh position={[0, -.32, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.25, 1.38, 28]} /><meshBasicMaterial color="#f7c761" /></mesh>}
    <mesh castShadow><boxGeometry args={[1.7, .48, .9]} /><meshStandardMaterial color={car.color} /></mesh>
    <mesh position={[-.12, .36, 0]} castShadow><boxGeometry args={[.83, .36, .76]} /><meshStandardMaterial color="#305267" metalness={.25} roughness={.2} /></mesh>
    {[[-.55, -.48], [.55, -.48], [-.55, .48], [.55, .48]].map(([wx, wz], i) => <mesh key={i} position={[wx, -.3, wz]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.18, .18, .14, 10]} /><meshStandardMaterial color="#263a40" /></mesh>)}
  </group>
}

function CityWorld({ buildings, cars, selection, onSelect, running, speed, hour }: { buildings: CityBuilding[]; cars: CityCar[]; selection: Selection; onSelect: (selection: Selection) => void; running: boolean; speed: number; hour: number }) {
  const occupied = useMemo(() => new Set(buildings.map(item => `${item.plotX},${item.plotZ}`)), [buildings])
  const night = hour < 6 || hour >= 19
  return <>
    <color attach="background" args={[night ? '#253d57' : '#cde8ec']} />
    <ambientLight intensity={night ? .7 : 1.4} color={night ? '#a9c8e6' : '#ffffff'} />
    <directionalLight position={[20, 36, 17]} intensity={night ? 1.1 : 2.6} color={night ? '#a2b8df' : '#fff2dc'} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-28} shadow-camera-right={28} shadow-camera-top={28} shadow-camera-bottom={-28} />
    <CityLandscape />
    <mesh position={[0, -.25, 0]} receiveShadow><boxGeometry args={[45, .4, 45]} /><meshStandardMaterial color="#8ca185" /></mesh>
    {roads.map(position => <group key={position}>
      <mesh position={[position, .01, 0]} receiveShadow><boxGeometry args={[1.85, .08, 43]} /><meshStandardMaterial color="#45575a" /></mesh>
      <mesh position={[0, .015, position]} receiveShadow><boxGeometry args={[43, .08, 1.85]} /><meshStandardMaterial color="#45575a" /></mesh>
      {Array.from({ length: 9 }, (_, index) => <group key={index}>
        <mesh position={[position, .063, -18 + index * 4.5]}><boxGeometry args={[.055, .006, 1.5]} /><meshBasicMaterial color="#e0cea3" /></mesh>
        <mesh position={[-18 + index * 4.5, .068, position]}><boxGeometry args={[1.5, .006, .055]} /><meshBasicMaterial color="#e0cea3" /></mesh>
      </group>)}
    </group>)}
    {plots.flatMap(x => plots.map(z => {
      const taken = occupied.has(`${x},${z}`)
      const active = selection?.type === 'plot' && selection.x === x && selection.z === z
      return <group key={`${x}-${z}`} position={[x, .07, z]} onClick={event => { event.stopPropagation(); onSelect({ type: 'plot', x, z }) }}>
        <mesh receiveShadow><boxGeometry args={[6.12, .18, 6.12]} /><meshStandardMaterial color={active ? '#e1c47a' : taken ? '#acbca1' : '#88ae8c'} /></mesh>
        <mesh position={[0, .11, 0]}><boxGeometry args={[6.18, .025, 6.18]} /><meshStandardMaterial color={active ? '#e8cc83' : '#adb7a3'} wireframe /></mesh>
      </group>
    }))}
    {buildings.map(building => <CityBuildingModel key={building.id} building={building} selected={selection?.type === 'building' && selection.id === building.id} onSelect={() => onSelect({ type: 'building', id: building.id })} />)}
    {cars.map((car, index) => <MovingCar key={car.id} car={car} index={index} running={running} speed={speed} selected={selection?.type === 'car' && selection.id === car.id} onSelect={() => onSelect({ type: 'car', id: car.id })} />)}
    <OrbitControls makeDefault minDistance={20} maxDistance={100} maxPolarAngle={Math.PI / 2.25} enableDamping target={[0, 0, 0]} />
  </>
}

export default function CityScene(props: { buildings: CityBuilding[]; cars: CityCar[]; selection: Selection; onSelect: (selection: Selection) => void; running: boolean; speed: number; hour: number }) {
  return <Canvas className="city-canvas" shadows="percentage" camera={{ position: [37, 39, 37], fov: 48, near: .1, far: 180 }} dpr={[1, 1.5]} fallback={<div className="city-fallback">3D graphics are unavailable in this browser. Your city data is still saved.</div>}>
    <CityWorld {...props} />
  </Canvas>
}
