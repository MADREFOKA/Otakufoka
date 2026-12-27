/** La lista de animes y personajes para el panel. Se vuelve a pedir cuando cambia. */
import { useEffect, useState } from 'react'
import type { DatosPanel } from '../../shared/datos'

export type DatosConImagenes = DatosPanel & { imagenes: Record<string, string> }

export function useDatos(revision: number) {
  const [datos, setDatos] = useState<DatosConImagenes | null>(null)
  useEffect(() => {
    let vivo = true
    fetch('/datos.json', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: DatosConImagenes) => vivo && setDatos(d))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [revision])
  return datos
}
