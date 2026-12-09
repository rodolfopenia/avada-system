import { useState } from 'react'

export default function CopyButton({ text }: { text: string }) {
  const [message, setMessage] = useState('Copiar código')

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setMessage('Código copiado'),
      () => setMessage('No se pudo copiar'),
    )

  return (
    <button type="button" onClick={copy} aria-live="polite">
      {message}
    </button>
  )
}
