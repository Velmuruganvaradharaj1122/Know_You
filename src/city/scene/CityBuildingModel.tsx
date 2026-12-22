import type { CityBuilding } from '../../storage/types'

function colorFor(id: string, choices: string[]) {
  let hash = 0
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) | 0
  return choices[Math.abs(hash) % choices.length]
}

function Tree({ x, z, size = 1 }: { x: number; z: number; size?: number }) {
  return <group position={[x, 0, z]} scale={size}>
    <mesh position={[0, .58, 0]} castShadow><cylinderGeometry args={[.12, .15, 1.1, 7]} /><meshStandardMaterial color="#785d42" /></mesh>
    <mesh position={[0, 1.4, 0]} castShadow><coneGeometry args={[.67, 1.65, 7]} /><meshStandardMaterial color="#276d53" /></mesh>
    <mesh position={[0, 1.92, 0]} castShadow><coneGeometry args={[.48, 1.24, 7]} /><meshStandardMaterial color="#398264" /></mesh>
  </group>
}

function Windows({ height, width, frontage, warm = false }: { height: number; width: number; frontage: number; warm?: boolean }) {
  const floors = Math.max(1, Math.floor((height - .5) / 1.15))
  const columns = width > 3.6 ? 3 : 2
  const xs = Array.from({ length: columns }, (_, index) => (index - (columns - 1) / 2) * (width / (columns + .35)))
  return <>
    {Array.from({ length: floors }, (_, level) => xs.map((x, index) => <group key={`${level}-${index}`}>
      <mesh position={[x, .95 + level * 1.13, frontage / 2 + .045]}><boxGeometry args={[width / (columns * 2.3), .58, .07]} /><meshStandardMaterial color={warm && (level + index) % 4 === 0 ? '#f2d491' : '#3a7588'} roughness={.3} metalness={.15} /></mesh>
      <mesh position={[frontage / 2 + .045, .95 + level * 1.13, x]} rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[width / (columns * 2.3), .58, .07]} /><meshStandardMaterial color={warm && (level + index) % 3 === 0 ? '#f2d491' : '#457d8e'} roughness={.3} metalness={.15} /></mesh>
    </group>))}
  </>
}

export default function CityBuildingModel({ building, selected, onSelect }: { building: CityBuilding; selected: boolean; onSelect: () => void }) {
  const { plotX: x, plotZ: z, kind } = building
  const tall = kind === 'Tower'
  const height = tall ? 10.5 : kind === 'Office' ? 6.3 : kind === 'Apartment' ? 5.1 : kind === 'Shop' ? 2.5 : kind === 'Warehouse' ? 2.8 : 2.7
  const width = tall ? 3.5 : kind === 'Home' ? 3.4 : 4.8
  const wall = kind === 'Home' ? colorFor(building.id, ['#ead5b9', '#dfbbaa', '#e7dbca'])
    : kind === 'Apartment' ? colorFor(building.id, ['#b99280', '#d6c5ad', '#bec8c4'])
      : kind === 'Tower' ? colorFor(building.id, ['#719fae', '#557f9d', '#8ca6ad'])
        : kind === 'Office' ? colorFor(building.id, ['#9db9bc', '#b1beb8', '#adc6c1'])
          : kind === 'Shop' ? '#e9c99b' : '#b9b7a6'
  const roof = kind === 'Home' ? '#a45c47' : kind === 'Shop' ? '#b97651' : tall ? '#3c6177' : '#697b7e'

  if (kind === 'Park') return <group position={[x, 0, z]} onClick={event => { event.stopPropagation(); onSelect() }}>
    <mesh position={[0, .17, 0]} receiveShadow><boxGeometry args={[5.8, .25, 5.8]} /><meshStandardMaterial color="#70a76f" /></mesh>
    <mesh position={[0, .31, 0]} receiveShadow><boxGeometry args={[.58, .05, 5.6]} /><meshStandardMaterial color="#d3caa4" /></mesh>
    <mesh position={[0, .32, 0]} receiveShadow><boxGeometry args={[5.6, .05, .58]} /><meshStandardMaterial color="#d3caa4" /></mesh>
    <Tree x={-1.8} z={-1.8} /><Tree x={1.8} z={-1.7} size={.85} /><Tree x={-1.8} z={1.8} size={.9} /><Tree x={1.9} z={1.7} />
    <mesh position={[0, .4, 0]} castShadow><cylinderGeometry args={[.55, .58, .2, 16]} /><meshStandardMaterial color="#e0d3ad" /></mesh>
    <mesh position={[0, .53, 0]}><cylinderGeometry args={[.42, .42, .04, 16]} /><meshStandardMaterial color="#56a8bf" metalness={.1} roughness={.2} /></mesh>
    {selected && <SelectionRing />}
  </group>

  if (kind === 'Stadium') return <group position={[x, 0, z]} onClick={event => { event.stopPropagation(); onSelect() }}>
    <mesh position={[0, .19, 0]} receiveShadow><boxGeometry args={[5.9, .25, 5.9]} /><meshStandardMaterial color="#c8c8bc" /></mesh>
    <mesh position={[0, .37, 0]} receiveShadow><boxGeometry args={[4.7, .05, 3.5]} /><meshStandardMaterial color="#4eae64" /></mesh>
    {[-1.5, -.5, .5, 1.5].map(position => <mesh key={position} position={[position, .405, 0]}><boxGeometry args={[.06, .01, 3.5]} /><meshBasicMaterial color="#9edfa1" /></mesh>)}
    {[-2.35, 2.35].map(position => <mesh key={position} position={[position, .47, 0]}><boxGeometry args={[.07, .06, 1.8]} /><meshBasicMaterial color="#f5f3e8" /></mesh>)}
    {[-2.65, 2.65].map(position => <mesh key={position} position={[0, .74, position]} castShadow><boxGeometry args={[5.8, .7, .45]} /><meshStandardMaterial color="#5e7175" /></mesh>)}
    {selected && <SelectionRing />}
  </group>

  return <group position={[x, 0, z]} onClick={event => { event.stopPropagation(); onSelect() }}>
    <mesh position={[0, .13, 0]} receiveShadow><boxGeometry args={[5.9, .24, 5.9]} /><meshStandardMaterial color="#b5b7a9" /></mesh>
    <mesh position={[0, height / 2 + .28, 0]} castShadow receiveShadow><boxGeometry args={[width, height, width]} /><meshStandardMaterial color={wall} roughness={.83} /></mesh>
    {tall && <mesh position={[0, height / 2 + .3, width / 2 + .04]}><boxGeometry args={[.24, height - .3, .07]} /><meshStandardMaterial color="#d1dcda" /></mesh>}
    {kind === 'Home' ? <mesh position={[0, height + .73, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.2, 1.4, 4]} /><meshStandardMaterial color={roof} roughness={.9} /></mesh> : <>
      <mesh position={[0, height + .35, 0]} castShadow><boxGeometry args={[width + .4, .24, width + .4]} /><meshStandardMaterial color={roof} /></mesh>
      {tall && <><mesh position={[0, height + .63, 0]} castShadow><boxGeometry args={[2.3, .42, 2.3]} /><meshStandardMaterial color="#254d67" /></mesh><mesh position={[0, height + 1.05, 0]} castShadow><boxGeometry args={[1.3, .44, 1.3]} /><meshStandardMaterial color="#d7ba77" /></mesh></>}
      {kind === 'Warehouse' && <mesh position={[0, height + .58, 0]}><boxGeometry args={[2.1, .28, 2.1]} /><meshStandardMaterial color="#9da8a3" /></mesh>}
    </>}
    <Windows height={height} width={width} frontage={width} warm={kind === 'Home' || kind === 'Shop'} />
    <mesh position={[0, .92, width / 2 + .06]}><boxGeometry args={[.83, 1.45, .09]} /><meshStandardMaterial color={kind === 'Shop' ? '#7b5a48' : '#4b5c5d'} /></mesh>
    {kind === 'Shop' && <mesh position={[0, 1.85, width / 2 + .33]} castShadow><boxGeometry args={[width + .3, .2, .8]} /><meshStandardMaterial color="#c66751" /></mesh>}
    {kind === 'Home' && <><Tree x={-2.35} z={-2.2} size={.52} /><Tree x={2.35} z={1.9} size={.46} /></>}
    {selected && <SelectionRing />}
  </group>
}

function SelectionRing() {
  return <mesh position={[0, .32, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[3.22, 3.39, 48]} /><meshBasicMaterial color="#f7c761" /></mesh>
}
