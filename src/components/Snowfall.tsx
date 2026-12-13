import { useMemo } from 'react'

export function Snowfall({ count = 48 }: { count?: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 8,
        duration: 8 + Math.random() * 10,
        size: 2 + Math.random() * 4,
        opacity: 0.35 + Math.random() * 0.5,
      })),
    [count],
  )

  return (
    <div aria-hidden className="snowfall">
      <style>{`
        .snowfall { pointer-events: none; position: fixed; inset: 0; overflow: hidden; z-index: 1; }
        .flake { position: absolute; top: -10px; border-radius: 50%; background: white; animation: fall linear infinite; }
        @keyframes fall { to { transform: translateY(110vh) translateX(20px); } }
      `}</style>
      {flakes.map((f) => (
        <span
          key={f.id}
          className="flake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDelay: `${f.delay}s`,
            animationDuration: `${f.duration}s`,
          }}
        />
      ))}
    </div>
  )
}
