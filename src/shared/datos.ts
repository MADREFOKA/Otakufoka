/**
 * Animes y personajes que usan los juegos. La lista de la app está en `datos/datos.json` del repo: se publica en
 * GitHub Pages y la app la descarga. Encima van los del usuario (`MisDatos`), que se guardan en su PC.
 * Nunca lleva imágenes, como mucho enlaces.
 */
import { CAMPOS } from './campos'
import { normalizar } from './texto'

export type Anime = { id: string; nombre: string; alias: string[] }

export type Personaje = {
  /** `<anime>/<personaje>` en la lista de la app; `mio-…` en los del usuario. */
  id: string
  nombre: string
  /** Id del anime. */
  anime: string
  /** Enlace https o, en los del usuario, `/medios/archivo`. Sin ella se busca al jugar. */
  imagen: string | null
  /** 1 = muy conocido … 5 = muy difícil */
  dificultad: number
  alias: string[]
  // Los valores posibles están en campos.ts. Vacío = no se sabe.
  papel: string | null
  sexo: string | null
  edad: string | null
  especie: string | null
  pelo: string[]
  poderes: string[]
  armas: string[]
  oficios: string[]
  rasgos: string[]
  caracter: string[]
}

export type Datos = {
  /** Fecha ISO en que se generó. */
  generado: string
  animes: Anime[]
  personajes: Personaje[]
}

/**
 * Lo que el usuario añade, cambia o quita. De los personajes de la lista se guarda solo lo que cambia: así, lo que
 * se corrija en la lista le sigue llegando en todo lo demás.
 */
export type MisDatos = {
  animes: Anime[]
  personajes: Personaje[]
  cambios: Record<string, Partial<Personaje>>
  quitados: string[]
  /** Los que ya ha dado por buenos al revisar la lista uno a uno. */
  revisados: string[]
}

/** Lo que recibe el buscador del panel. */
export type DatosPanel = Datos & {
  /** Ids añadidos o cambiados por el usuario. */
  mios: string[]
  /** De la lista de la app, los que ha quitado (para poder recuperarlos). */
  quitados: { id: string; nombre: string }[]
  revisados: string[]
  /** Todo lo del usuario, para descargarlo. */
  misDatos: MisDatos
}

export const datosVacios = (): Datos => ({ generado: '', animes: [], personajes: [] })
export const misDatosVacios = (): MisDatos => ({ animes: [], personajes: [], cambios: {}, quitados: [], revisados: [] })

const txt = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')
const lista = (x: unknown, n: number, max: number) => (Array.isArray(x) ? [...new Set(x.map((y) => txt(y, max)).filter(Boolean))].slice(0, n) : [])
const id = (x: unknown) => (typeof x === 'string' && /^[a-z0-9/-]{1,120}$/.test(x) ? x : null)

export const crearId = (nombre: string) => normalizar(nombre).replace(/ñ/g, 'n').replace(/ /g, '-').slice(0, 60) || 'x'

export function limpiarAnime(x: unknown): Anime | null {
  const o = (x ?? {}) as Partial<Anime>
  const i = id(o.id)
  const nombre = txt(o.nombre, 80)
  return i && nombre ? { id: i, nombre, alias: lista(o.alias, 10, 80) } : null
}

/** Comprueba un personaje (de internet, del disco o del formulario). Lo que no se reconoce se queda vacío. */
export function limpiarPersonaje(x: unknown): Personaje | null {
  const o = (x ?? {}) as Record<string, unknown>
  const i = id(o.id)
  const nombre = txt(o.nombre, 60)
  const anime = id(o.anime)
  if (!i || !nombre || !anime) return null
  const imagen = typeof o.imagen === 'string' && /^(https:\/\/[^\s"'<>]+|\/medios\/[^\s"'<>/\\]+)$/.test(o.imagen) ? o.imagen.slice(0, 500) : null
  const d = Math.round(Number(o.dificultad))
  const r: Record<string, unknown> = { id: i, nombre, anime, imagen, dificultad: d >= 1 && d <= 5 ? d : 3, alias: lista(o.alias, 10, 60) }
  for (const c of CAMPOS) {
    const v = (Array.isArray(o[c.id]) ? (o[c.id] as unknown[]) : [o[c.id]]).filter((y) => c.valores.some((z) => z[0] === y))
    r[c.id] = c.varios ? [...new Set(v)] : (v[0] ?? null)
  }
  return r as Personaje
}

const limpiarTodos = <T>(x: unknown, f: (y: unknown) => T | null): T[] => (Array.isArray(x) ? x.map(f).filter((y): y is NonNullable<typeof y> => !!y) : [])

export function limpiarMisDatos(x: unknown): MisDatos {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  const cambios: MisDatos['cambios'] = {}
  for (const [i, c] of Object.entries((o.cambios && typeof o.cambios === 'object' ? o.cambios : {}) as Record<string, object>)) {
    // Se comprueba como un personaje entero y se queda solo con los campos que venían.
    const p = id(i) && c && typeof c === 'object' ? limpiarPersonaje({ nombre: 'x', anime: 'x', ...c, id: i }) : null
    if (p) cambios[i] = Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'id' && k in c)) as Partial<Personaje>
  }
  return {
    animes: limpiarTodos(o.animes, limpiarAnime), personajes: limpiarTodos(o.personajes, limpiarPersonaje), cambios,
    quitados: limpiarTodos(o.quitados, id), revisados: limpiarTodos(o.revisados, id),
  }
}

/** Los campos en los que `p` es distinto de `base`. */
export const diferencias = (base: Personaje, p: Personaje): Partial<Personaje> =>
  Object.fromEntries(Object.entries(p).filter(([k, v]) => k !== 'id' && JSON.stringify(v) !== JSON.stringify(base[k as keyof Personaje]))) as Partial<Personaje>

/**
 * Antes de la 0.6.0 se guardaba entero cada personaje de la lista cambiado: se pasa a solo sus cambios. Y los cambios
 * que la lista ya trae dejan de serlo, para que no salgan como «cambiado» ni tapen correcciones futuras.
 */
export function ponerAlDia(m: MisDatos, base: Datos): MisDatos {
  const deLista = new Map(base.personajes.map((p) => [p.id, p]))
  const enteros = Object.fromEntries(m.personajes.filter((p) => deLista.has(p.id)).map((p) => [p.id, p]))
  const cambios = Object.fromEntries(Object.entries({ ...enteros, ...m.cambios }).flatMap(([id, c]) => {
    const suyo = deLista.get(id)
    const dif = suyo ? diferencias(suyo, { ...suyo, ...c }) : c
    return Object.keys(dif).length ? [[id, dif]] : []
  }))
  return { ...m, cambios, personajes: m.personajes.filter((p) => !deLista.has(p.id)) }
}

/** Acepta un datos.json aunque le falten listas o haya entradas malas; rechaza lo que no lo parece. */
export function validarDatos(x: unknown): Datos | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  if (!Array.isArray(o.personajes)) return null
  return { generado: typeof o.generado === 'string' ? o.generado : '', animes: limpiarTodos(o.animes, limpiarAnime), personajes: limpiarTodos(o.personajes, limpiarPersonaje) }
}

const encima = <T extends { id: string }>(base: T[], mios: T[], fuera: Set<string>): T[] => {
  const m = new Map(mios.map((x) => [x.id, x]))
  const r = base.filter((x) => !fuera.has(x.id)).map((x) => m.get(x.id) ?? x)
  const ya = new Set(base.map((x) => x.id))
  return [...r, ...mios.filter((x) => !ya.has(x.id))]
}

/** La lista de la app con lo del usuario encima. Sin su anime, un personaje no sale. */
export function mezclar(base: Datos, m: MisDatos): Datos {
  const fuera = new Set(m.quitados)
  const animes = encima(base.animes, m.animes, fuera)
  const hay = new Set(animes.map((a) => a.id))
  return { generado: base.generado, animes, personajes: encima(base.personajes, m.personajes, fuera).map((p) => (m.cambios[p.id] ? { ...p, ...m.cambios[p.id] } : p)).filter((p) => hay.has(p.anime)) }
}

export type AccionMisDatos =
  | { t: 'guardarAnime'; anime: unknown }
  | { t: 'guardarPersonaje'; personaje: unknown }
  /** Darlo por bueno (o no) al revisar la lista. */
  | { t: 'revisado'; id: string; si: boolean }
  /** Quita uno propio, u oculta uno de la lista. */
  | { t: 'quitarDato'; id: string }
  /** Deja uno de la lista como venía. */
  | { t: 'restaurarDato'; id: string }

/** Aplica un cambio del panel. Devuelve el mismo objeto si no vale. */
export function cambiarMisDatos(m: MisDatos, a: AccionMisDatos, base: Datos): MisDatos {
  const poner = <T extends { id: string }>(l: T[], x: T) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x])
  if (a.t === 'guardarAnime') {
    const x = limpiarAnime(a.anime)
    return x ? { ...m, animes: poner(m.animes, x) } : m
  }
  if (a.t === 'guardarPersonaje') {
    const x = limpiarPersonaje(a.personaje)
    if (!x || !mezclar(base, m).animes.some((y) => y.id === x.anime)) return m
    const original = base.personajes.find((y) => y.id === x.id)
    if (!original) return { ...m, personajes: poner(m.personajes, x) }
    const { [x.id]: _antes, ...resto } = m.cambios
    const dif = diferencias(original, x)
    return { ...m, cambios: Object.keys(dif).length ? { ...resto, [x.id]: dif } : resto }
  }
  const i = String(a.id)
  if (a.t === 'revisado') return { ...m, revisados: a.si ? [...new Set([...m.revisados, ...limpiarTodos([i], id)])] : m.revisados.filter((x) => x !== i) }
  const { [i]: _quitado, ...cambios } = m.cambios
  if (a.t === 'restaurarDato') return { ...m, cambios, animes: m.animes.filter((x) => x.id !== i), personajes: m.personajes.filter((x) => x.id !== i), quitados: m.quitados.filter((x) => x !== i) }
  const deLista = base.animes.some((x) => x.id === i) || base.personajes.some((x) => x.id === i)
  return {
    ...m,
    cambios,
    animes: m.animes.filter((x) => x.id !== i),
    // Con un anime propio se van también sus personajes propios.
    personajes: m.personajes.filter((x) => x.id !== i && (deLista || x.anime !== i)),
    quitados: deLista && !m.quitados.includes(i) ? [...m.quitados, i] : m.quitados,
  }
}

/** Resumen para enseñar en el panel. */
export type InfoDatos = {
  origen: 'internet' | 'cache' | 'incluidos' | 'ninguno'
  generado: string
  personajes: number
  animes: number
  /** Cuántos son del usuario. */
  mios: number
  /** Cambia cuando cambia la lista (para que el panel la vuelva a pedir). */
  revision: number
  error?: string
}
