/** Lo que un juego guarda de un personaje para enseñarlo, y cómo le llega la imagen después de repartir. */
import type { Personaje } from '../datos'

export type Mini = { id: string; nombre: string; imagen: string | null }

export const mini = (p: Personaje): Mini => ({ id: p.id, nombre: p.nombre, imagen: p.imagen })

/** La app encuentra las imágenes tras repartir y las manda con esta acción. */
export type AccionImagenes = { t: 'imagenes'; mapa: Record<string, string> }

export const ponerImagen = <T extends Mini | null>(m: T, mapa: Record<string, string>): T =>
  m && !m.imagen && typeof mapa[m.id] === 'string' ? { ...m, imagen: mapa[m.id] } : m

/** Ids que salen ahora, no salían antes y no tienen imagen. */
export function sinImagen(antes: (Mini | null)[], ahora: (Mini | null)[]): string[] {
  const ya = new Set(antes.map((m) => m?.id))
  return [...new Set(ahora.filter((m): m is Mini => !!m && !m.imagen && !ya.has(m.id)).map((m) => m.id))]
}
