/** De qué personajes se juega: animes, tema (pelo rubio, espada, fuego…) y lo conocidos que son. */
import { CAMPOS, etiquetas, nombreValor, type IdCampo } from '../campos'
import type { Datos, Personaje } from '../datos'

export type Fama = 1 | 2 | 3 | 5
export type Seleccion = {
  /** Ids; vacío = todos. */
  animes: string[]
  /** «pelo:rubio». Del mismo campo vale cualquiera; de campos distintos, tienen que cumplirse todos. */
  tema: string[]
  dificultad: Fama
}

export const SELECCION: Seleccion = { animes: [], tema: [], dificultad: 2 }

/** Acción común de los juegos que eligen personajes. */
export type AccionSeleccion = { t: 'seleccion'; seleccion: Partial<Seleccion> }

const VALIDAS = new Set(CAMPOS.flatMap((c) => c.valores.map((v) => `${c.id}:${v[0]}`)))

export function limpiarSeleccion(x: unknown, base: Seleccion = SELECCION): Seleccion {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Seleccion>
  const textos = (l: unknown, def: string[]) => (Array.isArray(l) ? [...new Set(l.filter((y): y is string => typeof y === 'string'))].slice(0, 300) : def)
  return {
    animes: textos(o.animes, base.animes),
    tema: textos(o.tema, base.tema).filter((e) => VALIDAS.has(e)),
    dificultad: ([1, 2, 3, 5] as unknown[]).includes(o.dificultad) ? o.dificultad! : base.dificultad,
  }
}

export function elegibles(d: Datos, s: Seleccion): Personaje[] {
  // Un anime que ya no está (lo ha quitado el usuario) no cuenta.
  const animes = new Set(s.animes.filter((id) => d.animes.some((a) => a.id === id)))
  const campos = new Map<string, string[]>()
  for (const e of s.tema) {
    const c = e.split(':')[0]
    campos.set(c, [...(campos.get(c) ?? []), e])
  }
  return d.personajes.filter((p) => {
    if (p.dificultad > s.dificultad || (animes.size && !animes.has(p.anime))) return false
    if (!campos.size) return true
    const suyas = new Set(etiquetas(p))
    return [...campos.values()].every((l) => l.some((e) => suyas.has(e)))
  })
}

/** Para que los jugadores sepan de qué va: «Naruto y Bleach · pelo rubio». Vacío si no se ha limitado nada. */
export function describir(d: Datos, s: Seleccion): string {
  const animes = s.animes.flatMap((id) => d.animes.find((a) => a.id === id)?.nombre ?? [])
  const lista = (l: string[], y: string) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${y} ${l.at(-1)}` : (l[0] ?? ''))
  const campos = CAMPOS.map((c) => s.tema.filter((e) => e.startsWith(`${c.id}:`)).map((e) => nombreValor(c.id as IdCampo, e.split(':')[1]).toLowerCase())).map((l, i) => (l.length ? `${CAMPOS[i].nombre.toLowerCase()}: ${lista(l, 'o')}` : ''))
  return [animes.length > 4 ? `${animes.length} animes` : lista(animes, 'y'), ...campos].filter(Boolean).join(' · ')
}

/** Los que no han salido hace poco (si quedan bastantes), para no repetir entre partidas. */
export function sinRepetir(l: Personaje[], recientes: string[], n: number): Personaje[] {
  const r = l.filter((p) => !recientes.includes(p.id))
  return r.length >= n ? r : l
}
export const apuntarRecientes = (recientes: string[], ids: string[]) => [...recientes, ...ids].slice(-60)
