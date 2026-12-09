import type { CSSProperties } from 'react'

// Brillos solo con CSS. Las posiciones son fijas para no recalcular nada.
const SPARKS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  '--duration': `${10 + (i % 7) * 2}s`,
  '--delay': `${-(i * 1.3)}s`,
  '--size': `${2 + (i % 3)}px`,
}))

const GLINTS = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 47 + 5) % 98}%`,
  top: `${(i * 29 + 9) % 94}%`,
  '--duration': `${3 + (i % 5)}s`,
  '--delay': `${-(i * 0.8)}s`,
  '--size': `${7 + (i % 4) * 4}px`,
}))

export default function MagicBackground() {
  return (
    <div className="magic-background" aria-hidden="true">
      <div className="starfield" />
      {GLINTS.map((style, i) => (
        <span key={`g${i}`} className="glint" style={style as CSSProperties} />
      ))}
      {SPARKS.map((style, i) => (
        <span key={`s${i}`} className="spark" style={style as CSSProperties} />
      ))}
    </div>
  )
}
