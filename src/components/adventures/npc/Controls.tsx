// Controles "de videojuego": se marca con un clic en vez de escribir números.
import type { ReactNode } from 'react'

/** Barras de nivel. Pulsar la que ya está en el tope la quita. */
export function Pips({
  label, value, max, names, onChange,
}: {
  label: string
  value: number
  max: number
  /** Nombre de cada nivel, desde el 1. */
  names?: string[]
  onChange: (value: number) => void
}) {
  return (
    <div className="pips" role="group" aria-label={label}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          className={n <= value ? 'on' : undefined}
          aria-label={`${label}: ${names?.[n - 1] ?? n}`}
          aria-pressed={n === value}
          title={names?.[n - 1] ?? String(n)}
          onClick={() => onChange(n === value ? n - 1 : n)}
        />
      ))}
    </div>
  )
}

/** Píldoras para elegir una sola opción. */
export function Options<T extends string>({
  label, options, value, onChange,
}: {
  label: string
  options: readonly (readonly [T, ReactNode])[]
  value: T | undefined
  onChange: (value: T) => void
}) {
  return (
    <div className="options" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** Píldoras que se encienden y apagan. */
export function Toggles({
  label, names, selected, onChange,
}: {
  label: string
  names: { name: string; hint?: string }[]
  selected: string[]
  onChange: (selected: string[]) => void
}) {
  return (
    <div className="options" role="group" aria-label={label}>
      {names.map(({ name, hint }) => (
        <button
          key={name}
          type="button"
          title={hint}
          aria-pressed={selected.includes(name)}
          onClick={() => onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name])}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

/** Sección que se pliega, con un contador de lo elegido. */
export function Fold({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details className="entry">
      <summary>
        {title}
        {!!count && <small>{count}</small>}
      </summary>
      <div className="entry-body">{children}</div>
    </details>
  )
}
