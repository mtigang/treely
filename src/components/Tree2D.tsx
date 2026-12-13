import type { TreeMessage } from '../config/tree'
import { treeConfig } from '../config/tree'

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

export function Tree2D({
  messages,
  onSelect,
}: {
  messages: TreeMessage[]
  onSelect: (m: TreeMessage) => void
}) {
  const colors = treeConfig.theme.ornamentColors
  return (
    <div className="tree2d">
      <svg className="tree2d-svg" viewBox="0 0 300 420" role="img" aria-label="درخت دوبعدی">
        <polygon points="150,40 60,160 240,160" fill="#1d6a3c" />
        <polygon points="150,90 45,210 255,210" fill="#1a5f36" />
        <polygon points="150,145 35,280 265,280" fill="#174f2e" />
        <rect x="138" y="280" width="24" height="60" rx="4" fill="#6b4423" />
        <polygon points="150,18 158,36 142,36" fill="#f1c40f" />
        {messages.slice(0, 60).map((m, i) => {
          const h = hash(m.id)
          const layer = i % 3
          const y = 90 + layer * 55 + (h % 35)
          const spread = 35 + layer * 28
          const x = 150 + ((h % 100) / 100 - 0.5) * spread * 2
          const color = m.ornament_color || colors[h % colors.length]
          return (
            <circle
              key={m.id}
              className="ornament2d"
              cx={x}
              cy={y}
              r={6}
              fill={color}
              stroke="#fff6"
              strokeWidth={1}
              onClick={() => onSelect(m)}
            />
          )
        })}
      </svg>
    </div>
  )
}
