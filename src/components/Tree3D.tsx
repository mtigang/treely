import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import { useMemo } from 'react'
import type { TreeMessage } from '../config/tree'
import { treeConfig } from '../config/tree'

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function TreeMesh({
  messages,
  onSelect,
}: {
  messages: TreeMessage[]
  onSelect: (m: TreeMessage) => void
}) {
  const colors = treeConfig.theme.ornamentColors
  const ornaments = useMemo(() => {
    return messages.slice(0, 80).map((m, i) => {
      const h = hash(m.id)
      const layer = (i % 5) + 1
      const y = 2.2 - layer * 0.55
      const radius = 0.35 + layer * 0.22
      const angle = (h % 360) * (Math.PI / 180)
      return {
        m,
        position: [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as [number, number, number],
        color: m.ornament_color || colors[h % colors.length],
      }
    })
  }, [messages, colors])

  return (
    <group>
      <mesh position={[0, -1.6, 0]}>
        <cylinderGeometry args={[0.12, 0.16, 0.9, 12]} />
        <meshStandardMaterial color="#6b4423" />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[0, 1.6 - i * 0.55, 0]}>
          <coneGeometry args={[0.55 + i * 0.28, 0.9, 16]} />
          <meshStandardMaterial color={i % 2 ? '#1f6b3a' : '#185a31'} roughness={0.75} />
        </mesh>
      ))}
      <mesh position={[0, 2.55, 0]}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshStandardMaterial color="#f1c40f" emissive="#f1c40f" emissiveIntensity={0.6} />
      </mesh>
      {ornaments.map(({ m, position, color }) => (
        <mesh
          key={m.id}
          position={position}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(m)
          }}
        >
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} metalness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

export function Tree3D({
  messages,
  onSelect,
}: {
  messages: TreeMessage[]
  onSelect: (m: TreeMessage) => void
}) {
  return (
    <div className="tree-stage">
      <Canvas camera={{ position: [0, 1.2, 4.2], fov: 45 }} dpr={[1, 1.75]}>
        <color attach="background" args={['#0a1628']} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[3, 5, 2]} intensity={1.1} color="#fff2d6" />
        <pointLight position={[-2, 2, 2]} intensity={0.5} color="#7ec8ff" />
        <Stars radius={40} depth={20} count={120} factor={2} fade speed={0.6} />
        <TreeMesh messages={messages} onSelect={onSelect} />
        <OrbitControls enablePan={false} minDistance={2.5} maxDistance={7} maxPolarAngle={Math.PI / 1.7} />
      </Canvas>
    </div>
  )
}
