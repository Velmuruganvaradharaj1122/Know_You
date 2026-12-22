const lightPositions = [-16, -8, 0, 8, 16]

function StreetTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return <group position={[x, .04, z]} scale={scale}>
    <mesh position={[0, .52, 0]} castShadow><cylinderGeometry args={[.1, .13, 1.05, 6]} /><meshStandardMaterial color="#715e48" /></mesh>
    <mesh position={[0, 1.3, 0]} castShadow><coneGeometry args={[.57, 1.52, 7]} /><meshStandardMaterial color="#397c59" /></mesh>
    <mesh position={[0, 1.85, 0]} castShadow><coneGeometry args={[.4, 1.2, 7]} /><meshStandardMaterial color="#4a906b" /></mesh>
  </group>
}

function StreetLamp({ x, z }: { x: number; z: number }) {
  return <group position={[x, 0, z]}>
    <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[.055, .07, 2.3, 6]} /><meshStandardMaterial color="#43585a" /></mesh>
    <mesh position={[.18, 2.3, 0]}><boxGeometry args={[.45, .07, .08]} /><meshStandardMaterial color="#43585a" /></mesh>
    <mesh position={[.36, 2.25, 0]}><boxGeometry args={[.16, .07, .16]} /><meshStandardMaterial color="#ffe7a6" emissive="#f3c978" emissiveIntensity={.5} /></mesh>
  </group>
}

export default function CityLandscape() {
  return <group>
    <mesh position={[-27, -.34, 0]} receiveShadow><boxGeometry args={[8, .19, 56]} /><meshStandardMaterial color="#52a8c4" metalness={.12} roughness={.26} /></mesh>
    <mesh position={[-23.1, -.18, 0]} receiveShadow><boxGeometry args={[.45, .34, 55]} /><meshStandardMaterial color="#c2c6ad" /></mesh>
    {Array.from({ length: 15 }, (_, index) => <mesh key={index} position={[-27 + (index % 3) * 1.8, -.23, -25 + Math.floor(index / 3) * 10]} rotation={[-Math.PI / 2, 0, -.3]}><planeGeometry args={[.8, .06]} /><meshBasicMaterial color="#b5e9e8" /></mesh>)}
    <mesh position={[-26, .06, 0]} castShadow><boxGeometry args={[8, .34, 2.3]} /><meshStandardMaterial color="#9b9e91" /></mesh>
    {[-28.3, -23.7].map(x => <mesh key={x} position={[x, .43, 0]}><boxGeometry args={[.12, .55, 2.35]} /><meshStandardMaterial color="#6d7770" /></mesh>)}
    {lightPositions.map((z, index) => <StreetTree key={z} x={-22.9} z={z + 1.8} scale={index % 2 ? .72 : .84} />)}
    {lightPositions.map((z, index) => <StreetTree key={`east-${z}`} x={22.9} z={z - 1.9} scale={index % 2 ? .72 : .84} />)}
    {lightPositions.map((x, index) => <StreetTree key={`north-${x}`} x={x + 2} z={-22.8} scale={index % 2 ? .75 : .88} />)}
    {lightPositions.map((x, index) => <StreetLamp key={`lamp-${x}`} x={x + 3.35} z={index % 2 ? 3.35 : -4.65} />)}
    <mesh position={[0, -.35, -26]} receiveShadow><boxGeometry args={[50, .16, 5]} /><meshStandardMaterial color="#93a285" /></mesh>
    <mesh position={[0, -.35, 26]} receiveShadow><boxGeometry args={[50, .16, 5]} /><meshStandardMaterial color="#93a285" /></mesh>
    <mesh position={[25, -.35, 0]} receiveShadow><boxGeometry args={[5, .16, 52]} /><meshStandardMaterial color="#93a285" /></mesh>
  </group>
}
