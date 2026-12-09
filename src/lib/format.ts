export const formatNumber = (value: number) => value.toLocaleString('es-ES')

// Se añade la hora para que la fecha no cambie de día según la zona horaria.
export const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
