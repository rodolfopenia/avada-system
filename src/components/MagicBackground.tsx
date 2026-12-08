import type { CSSProperties } from 'react'

// Chispas flotantes solo con CSS. Las posiciones son fijas para no recalcular nada.
const SPARKS = Array.from({ length: 24 }, (_, i) => ({
  left: `${(i * 41) % 100}%`,
  '--duration': `${9 + (i % 7) * 2}s`,
  '--delay': `${-(i * 1.7)}s`,
  '--size': `${2 + (i % 3)}px`,
}))

export default function MagicBackground() {
  return (
    <div className="magic-background" aria-hidden="true">
      <div className="fog" />
      {SPARKS.map((style, i) => (
        <span key={i} className="spark" style={style as CSSProperties} />
      ))}
    </div>
  )
}
