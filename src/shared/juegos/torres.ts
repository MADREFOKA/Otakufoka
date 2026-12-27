/**
 * Las torres: alguien piensa una temática secreta («rubios», «usan espada», «los que cocinan bien»…) y los demás van
 * diciendo personajes. Los que cumplen suben a la torre; los que no, se quedan fuera. Gana quien adivina la temática.
 *
 * Puede pensarla la app, el presentador o un jugador desde su móvil. Si es una temática de la lista (campos.ts o un
 * anime), la app contesta sola; si es libre, contesta quien la ha pensado. Se juega con móviles o a viva voz: el
 * presentador puede apuntar personajes, contestar y dar por acertada la temática.
 */
import { CAMPOS, contarEtiquetas, etiquetas, nombreValor, textoPista, valoresDe, type IdCampo } from '../campos'
import type { Datos, Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'
import { normalizar } from '../texto'
import { mini, ponerImagen, sinImagen, type AccionImagenes, type Mini } from './mini'
import { elegibles, limpiarSeleccion, SELECCION, type AccionSeleccion, type Seleccion } from './seleccion'

export const MAX_TORRES = 12
/** Para que la app elija una temática tienen que cumplirla al menos estos. */
export const MIN_CUMPLEN = 6

/** `lista`: una o dos etiquetas («pelo:rubio», «anime:naruto»), y tienen que cumplirse todas. */
export type Tematica = { tipo: 'lista'; etiquetas: string[] } | { tipo: 'libre'; texto: string }
/** «duda»: la app no tiene ese dato del personaje. */
export type Respuesta = 'si' | 'no' | 'duda'
export type Dicho = { n: number; personaje: Mini; quien: string; respuesta: Respuesta | null }
export type Intento = { n: number; id: string; quien: string; texto: string; bien: boolean | null; /** partes acertadas de una temática doble */ partes?: number }
/** Quién piensa: la app, el presentador o el id de un jugador. */
export type Piensa = 'app' | 'presentador' | string

export type EstadoTorres = {
  fase: 'lobby' | 'pensando' | 'jugando' | 'fin'
  piensa: Piensa
  /** La app junta dos datos en vez de uno. */
  doble: boolean
  seleccion: Seleccion
  jugadores: { id: string; nombre: string }[]
  tematica: Tematica | null
  dichos: Dicho[]
  intentos: Intento[]
  turno: number
  ganador: string | null
  puntos: Record<string, { nombre: string; puntos: number }>
  /** Temáticas que ha puesto la app hace poco. */
  recientes: string[]
  /** Lo que busca cada jugador en su móvil. */
  busca: Record<string, string>
  /** OBS enseña la temática al público. */
  verTematica: boolean
  /** El presentador también adivina: el panel no la enseña. */
  presentadorJuega: boolean
}

export type AccionTorres =
  | { t: 'config'; piensa?: Piensa; doble?: boolean }
  | AccionSeleccion
  | { t: 'empezar' }
  | { t: 'tematica'; tematica: Tematica }
  /** El presentador apunta lo que alguien dice en voz alta (id de la lista, o nombre suelto). */
  | { t: 'decir'; id?: string; nombre?: string }
  | { t: 'responder'; n: number; respuesta: Respuesta }
  | { t: 'quitar'; n: number }
  | { t: 'juzgar'; n: number; bien: boolean }
  /** Lo ha acertado de viva voz (quien: id de jugador, o null si no juega con móvil). */
  | { t: 'acertado'; quien: string | null }
  | { t: 'turno'; i: number }
  | { t: 'rendirse' }
  | { t: 'otra' }
  | { t: 'lobby' }
  | { t: 'borrarPuntos' }
  | { t: 'verTematica'; ver: boolean }
  | { t: 'presentadorJuega'; si: boolean }
  | AccionImagenes

// ── Temáticas ───────────────────────────────────────────────────────────────────────────────────────────────────

const esAnime = (e: string) => e.startsWith('anime:')
const existe = (d: Datos, e: string) => (esAnime(e) ? d.animes.some((a) => a.id === e.slice(6)) : CAMPOS.some((c) => c.valores.some((v) => `${c.id}:${v[0]}` === e)))
const tiene = (p: Personaje, e: string) => (esAnime(e) ? p.anime === e.slice(6) : etiquetas(p).includes(e))
/** Si el personaje no tiene nada puesto en ese campo, no se puede contestar que no. */
const seSabe = (p: Personaje, e: string) => esAnime(e) || valoresDe(p, e.split(':')[0] as IdCampo).length > 0

export function contestar(p: Personaje, t: string[]): Respuesta {
  if (t.some((e) => !tiene(p, e) && seSabe(p, e))) return 'no'
  return t.every((e) => tiene(p, e)) ? 'si' : 'duda'
}

export function textoTematica(d: Datos, t: Tematica): string {
  if (t.tipo === 'libre') return t.texto
  const x = t.etiquetas
    .map((e) => {
      if (esAnime(e)) return `sale en ${d.animes.find((a) => a.id === e.slice(6))?.nombre ?? '?'}`
      const [c, v] = e.split(':') as [IdCampo, string]
      return textoPista(e) ?? `${CAMPOS.find((y) => y.id === c)?.nombre.toLowerCase()}: ${nombreValor(c, v).toLowerCase()}`
    })
    .join(' y ')
  return x.charAt(0).toUpperCase() + x.slice(1)
}

export function limpiarTematica(d: Datos, x: unknown): Tematica | null {
  const o = (x ?? {}) as { tipo?: unknown; etiquetas?: unknown; texto?: unknown }
  if (o.tipo === 'libre') {
    const texto = typeof o.texto === 'string' ? o.texto.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) : ''
    return texto ? { tipo: 'libre', texto } : null
  }
  const l = Array.isArray(o.etiquetas) ? [...new Set(o.etiquetas.filter((e): e is string => typeof e === 'string' && existe(d, e)))].slice(0, 2) : []
  return l.length ? { tipo: 'lista', etiquetas: l } : null
}

/** Una temática al azar que cumplan bastantes de los elegidos, pero no casi todos. El carácter no: es discutible. */
export function pensar(l: Personaje[], doble: boolean, recientes: string[], azar: () => number): string[] | null {
  const n = contarEtiquetas(l)
  const vale = (k: number) => k >= MIN_CUMPLEN && k <= l.length * 0.45
  const sueltas = [...n].filter(([e, k]) => k >= MIN_CUMPLEN && textoPista(e) && !e.startsWith('caracter:')).map(([e]) => e)
  let opciones: string[][]
  if (doble) {
    const suyas = l.map((p) => new Set(etiquetas(p)))
    opciones = sueltas
      .flatMap((a, i) => sueltas.slice(i + 1).filter((b) => a.split(':')[0] !== b.split(':')[0]).map((b) => [a, b]))
      // Que ninguna de las dos sobre: juntas tienen que ser bastante más raras que cada una.
      .filter(([a, b]) => {
        const k = suyas.filter((s) => s.has(a) && s.has(b)).length
        return vale(k) && k < Math.min(n.get(a)!, n.get(b)!) * 0.8
      })
  } else opciones = sueltas.filter((e) => vale(n.get(e)!)).map((e) => [e])
  const nuevas = opciones.filter((o) => !recientes.includes(o.join('+')))
  const de = nuevas.length ? nuevas : opciones
  return de.length ? de[Math.floor(azar() * de.length)] : null
}

/** Si con esa selección puede salir alguna temática (se recuerda la última respuesta: las dobles cuestan de mirar). */
let ultima: { d: Datos; s: Seleccion; doble: boolean; r: boolean } | null = null
const hayTematica = (d: Datos, s: Seleccion, doble: boolean) => {
  if (ultima?.d !== d || ultima.s !== s || ultima.doble !== doble) ultima = { d, s, doble, r: !!pensar(elegibles(d, s), doble, [], () => 0) }
  return ultima.r
}

// ── Partida ─────────────────────────────────────────────────────────────────────────────────────────────────────

const PRESENTADOR = 'presentador'
const nombreDe = (e: EstadoTorres, id: string) => e.jugadores.find((j) => j.id === id)?.nombre ?? ''
/** Los que adivinan: todos menos quien la ha pensado. */
const adivinan = (e: EstadoTorres) => e.jugadores.filter((j) => j.id !== e.piensa)
const leToca = (e: EstadoTorres) => {
  const l = adivinan(e)
  return l.length ? l[e.turno % l.length] : null
}
const siguienteTurno = (e: EstadoTorres): EstadoTorres => ({ ...e, turno: adivinan(e).length ? (e.turno + 1) % adivinan(e).length : 0 })
const esperando = (e: EstadoTorres) => e.dichos.some((d) => d.respuesta === null) || e.intentos.some((i) => i.bien === null)
const numero = (l: { n: number }[]) => (l.at(-1)?.n ?? 0) + 1

const inicial = (): EstadoTorres => ({
  fase: 'lobby', piensa: 'app', doble: false, seleccion: { ...SELECCION, dificultad: 5 }, jugadores: [], tematica: null, dichos: [], intentos: [], turno: 0,
  ganador: null, puntos: {}, recientes: [], busca: {}, verTematica: false, presentadorJuega: false,
})

const conservar = (e: EstadoTorres): EstadoTorres => ({
  ...inicial(), piensa: e.piensa, doble: e.doble, seleccion: e.seleccion, puntos: e.puntos, recientes: e.recientes, verTematica: e.verTematica, presentadorJuega: e.presentadorJuega,
})

function empezar(e: EstadoTorres, ctx: Contexto): EstadoTorres {
  const jugadores = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_TORRES).map(({ id, nombre }) => ({ id, nombre }))
  const base = { ...conservar(e), jugadores }
  if (e.piensa !== 'app') {
    if (e.piensa !== PRESENTADOR && !jugadores.some((j) => j.id === e.piensa)) return e
    return { ...base, fase: 'pensando' }
  }
  const t = pensar(elegibles(ctx.datos, e.seleccion), e.doble, e.recientes, ctx.azar)
  return t ? { ...base, fase: 'jugando', tematica: { tipo: 'lista', etiquetas: t }, recientes: [...e.recientes, t.join('+')].slice(-20) } : e
}

function decir(e: EstadoTorres, x: { id?: unknown; nombre?: unknown }, quien: string, ctx: Contexto): EstadoTorres {
  if (e.fase !== 'jugando' || !e.tematica || esperando(e)) return e
  const p = typeof x.id === 'string' ? ctx.datos.personajes.find((y) => y.id === x.id) : undefined
  const suelto = typeof x.nombre === 'string' ? x.nombre.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : ''
  // Uno que no está en la lista solo lo puede juzgar una persona.
  if (!p && (!suelto || e.tematica.tipo === 'lista')) return e
  const m: Mini = p ? mini(p) : { id: `suelto:${normalizar(suelto)}`, nombre: suelto, imagen: null }
  if (e.dichos.some((d) => d.personaje.id === m.id)) return e
  const respuesta = p && e.tematica.tipo === 'lista' ? contestar(p, e.tematica.etiquetas) : null
  const r = { ...e, busca: {}, dichos: [...e.dichos, { n: numero(e.dichos), personaje: m, quien, respuesta }] }
  return respuesta ? siguienteTurno(r) : r
}

function responder(e: EstadoTorres, n: unknown, respuesta: unknown): EstadoTorres {
  const d = e.dichos.find((y) => y.n === n)
  if (e.fase !== 'jugando' || !d || (respuesta !== 'si' && respuesta !== 'no') || d.respuesta === respuesta) return e
  const r = { ...e, dichos: e.dichos.map((y) => (y === d ? { ...y, respuesta: respuesta as Respuesta } : y)) }
  return d.respuesta === null ? siguienteTurno(r) : r
}

function acierto(e: EstadoTorres, quien: string | null): EstadoTorres {
  const nombre = quien ? nombreDe(e, quien) : ''
  const puntos = nombre && quien ? { ...e.puntos, [quien]: { nombre, puntos: (e.puntos[quien]?.puntos ?? 0) + 1 } } : e.puntos
  // Lo que quedase por contestar ya da igual.
  return { ...e, fase: 'fin', ganador: nombre || null, puntos, dichos: e.dichos.filter((d) => d.respuesta !== null), intentos: e.intentos.filter((i) => i.bien !== null) }
}

/** Alguien dice cuál cree que es. Las de la lista se comprueban solas; las libres las juzga quien la pensó. */
function adivinar(e: EstadoTorres, x: { etiquetas?: unknown; texto?: unknown }, quien: string, ctx: Contexto): EstadoTorres {
  if (e.fase !== 'jugando' || !e.tematica || esperando(e)) return e
  const t = limpiarTematica(ctx.datos, e.tematica.tipo === 'lista' ? { tipo: 'lista', etiquetas: x.etiquetas } : { tipo: 'libre', texto: x.texto })
  if (!t) return e
  const intento: Intento = { n: numero(e.intentos), id: quien, quien: nombreDe(e, quien), texto: textoTematica(ctx.datos, t), bien: null }
  if (t.tipo === 'libre') return { ...e, intentos: [...e.intentos, intento] }
  const buenas = (e.tematica as { etiquetas: string[] }).etiquetas
  const partes = t.etiquetas.filter((y) => buenas.includes(y)).length
  const bien = partes === buenas.length && t.etiquetas.length === buenas.length
  const r = { ...e, intentos: [...e.intentos, { ...intento, bien, ...(buenas.length > 1 ? { partes } : {}) }] }
  return bien ? acierto(r, quien) : siguienteTurno(r)
}

function juzgar(e: EstadoTorres, n: unknown, bien: boolean): EstadoTorres {
  const i = e.intentos.find((y) => y.n === n)
  if (e.fase !== 'jugando' || !i || i.bien !== null) return e
  const r = { ...e, intentos: e.intentos.map((y) => (y === i ? { ...y, bien } : y)) }
  return bien ? acierto(r, i.id) : siguienteTurno(r)
}

/** Personajes de toda la lista para el buscador del móvil o del panel. */
export function buscarPersonaje(d: Datos, texto: string, max = 8): { id: string; nombre: string; anime: string }[] {
  const q = normalizar(texto)
  if (q.length < 2) return []
  const nota = (p: Personaje) => Math.min(...[p.nombre, ...p.alias].map((x) => { const y = normalizar(x); return y === q ? 0 : y.startsWith(q) ? 1 : y.includes(` ${q}`) ? 2 : y.includes(q) ? 3 : 9 }))
  return d.personajes
    .map((p) => ({ p, s: nota(p) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.p.dificultad - b.p.dificultad)
    .slice(0, max)
    .map(({ p }) => ({ id: p.id, nombre: p.nombre, anime: d.animes.find((a) => a.id === p.anime)?.nombre ?? '' }))
}

/** Al acabar, algunos que también entraban. */
const otrosQueEntran = (e: EstadoTorres, ctx: Contexto) => {
  const t = e.tematica
  if (e.fase !== 'fin' || t?.tipo !== 'lista') return []
  return ctx.datos.personajes.filter((p) => contestar(p, t.etiquetas) === 'si' && !e.dichos.some((d) => d.personaje.id === p.id)).sort((a, b) => a.dificultad - b.dificultad).slice(0, 5).map((p) => p.nombre)
}

const clasificacion = (e: EstadoTorres) => Object.values(e.puntos).sort((a, b) => b.puntos - a.puntos)

export const torres = definirJuego<EstadoTorres, AccionTorres>({
  id: 'torres',
  nombre: 'Las torres',
  descripcion: 'Alguien piensa una temática secreta; los demás dicen personajes, ven cuáles entran en la torre y la adivinan.',
  inicial,
  recuperar: (g) => ({ ...inicial(), ...g, seleccion: limpiarSeleccion(g.seleccion, inicial().seleccion) }),
  reiniciar: conservar,
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config': {
        if (e.fase === 'pensando' || e.fase === 'jugando') return e
        const piensa = a.piensa === 'app' || a.piensa === PRESENTADOR || ctx.sala.jugadores.some((j) => j.id === a.piensa) ? a.piensa! : e.piensa
        return { ...e, piensa, doble: typeof a.doble === 'boolean' ? a.doble : e.doble, ...(piensa === PRESENTADOR ? { presentadorJuega: false } : {}) }
      }
      case 'seleccion':
        return e.fase === 'pensando' || e.fase === 'jugando' ? e : { ...e, seleccion: limpiarSeleccion(a.seleccion, e.seleccion) }
      case 'empezar':
        return e.fase === 'lobby' || e.fase === 'fin' ? empezar(e, ctx) : e
      case 'otra': {
        if (e.fase !== 'fin') return e
        // Si pensaba un jugador, ahora piensa el siguiente.
        const con = ctx.sala.jugadores.filter((j) => j.conectado)
        const i = con.findIndex((j) => j.id === e.piensa)
        const piensa = e.piensa === 'app' || e.piensa === PRESENTADOR || !con.length ? e.piensa : con[(i + 1) % con.length].id
        return empezar({ ...e, piensa }, ctx)
      }
      case 'tematica': {
        const t = e.fase === 'pensando' && e.piensa === PRESENTADOR ? limpiarTematica(ctx.datos, a.tematica) : null
        return t ? { ...e, fase: 'jugando', tematica: t } : e
      }
      case 'decir':
        return decir(e, a, leToca(e)?.nombre ?? '', ctx)
      case 'responder':
        return responder(e, a.n, a.respuesta)
      case 'quitar':
        return e.fase === 'jugando' && e.dichos.some((d) => d.n === a.n) ? { ...e, dichos: e.dichos.filter((d) => d.n !== a.n) } : e
      case 'juzgar':
        return juzgar(e, a.n, !!a.bien)
      case 'acertado':
        return e.fase === 'jugando' ? acierto(e, typeof a.quien === 'string' && adivinan(e).some((j) => j.id === a.quien) ? a.quien : null) : e
      case 'turno':
        return e.fase === 'jugando' && a.i >= 0 && a.i < adivinan(e).length ? { ...e, turno: Math.floor(a.i) } : e
      case 'rendirse':
        return e.fase === 'jugando' ? acierto(e, null) : e
      case 'lobby':
        return e.fase === 'lobby' ? e : conservar(e)
      case 'borrarPuntos':
        return Object.keys(e.puntos).length ? { ...e, puntos: {} } : e
      case 'verTematica':
        return e.presentadorJuega || e.verTematica === !!a.ver ? e : { ...e, verTematica: !!a.ver }
      case 'presentadorJuega':
        // Si la piensa él, no puede adivinarla. Y si juega, OBS no la enseña (la vería en la vista previa).
        return e.piensa === PRESENTADOR || e.presentadorJuega === !!a.si ? e : { ...e, presentadorJuega: !!a.si, verTematica: a.si ? false : e.verTematica }
      case 'imagenes':
        return { ...e, dichos: e.dichos.map((d) => ({ ...d, personaje: ponerImagen(d.personaje, a.mapa) })) }
      default:
        return e
    }
  },
  efectos: (antes, despues) => {
    const ids = sinImagen(antes.dichos.map((d) => d.personaje), despues.dichos.map((d) => d.personaje)).filter((i) => !i.startsWith('suelto:'))
    return ids.length ? [{ t: 'imagenes', ids }] : []
  },
  historial: (antes, d, ctx) =>
    d.fase === 'fin' && antes.fase !== 'fin' && d.tematica
      ? { titulo: d.ganador ? `La adivina ${d.ganador}` : 'Temática descubierta', detalle: `${textoTematica(ctx.datos, d.tematica)} · ${d.dichos.length} personajes dichos` }
      : null,
  jugador: {
    vista: (e, id, ctx): VistaTorresJugador => {
      const pienso = e.piensa === id
      const toca = leToca(e)
      return {
        fase: e.fase,
        enPartida: e.jugadores.some((j) => j.id === id),
        pienso,
        quienPiensa: e.piensa === 'app' ? 'La app' : e.piensa === PRESENTADOR ? 'El presentador' : nombreDe(e, e.piensa),
        meToca: toca?.id === id,
        turno: toca?.nombre ?? null,
        tipo: e.tematica?.tipo ?? null,
        partes: e.tematica?.tipo === 'lista' ? e.tematica.etiquetas.length : 1,
        tematica: e.tematica && (pienso || e.fase === 'fin') ? textoTematica(ctx.datos, e.tematica) : null,
        dichos: e.dichos,
        intentos: e.intentos,
        ganador: e.ganador,
        esperando: esperando(e),
        busca: e.busca[id] ?? '',
        encontrados: e.fase === 'jugando' && toca?.id === id ? buscarPersonaje(ctx.datos, e.busca[id] ?? '').filter((x) => !e.dichos.some((d) => d.personaje.id === x.id)) : [],
        animes: (e.fase === 'pensando' && pienso) || (e.fase === 'jugando' && !pienso) ? ctx.datos.animes.map(({ id, nombre }) => ({ id, nombre })) : [],
        otros: otrosQueEntran(e, ctx),
        puntos: clasificacion(e),
      }
    },
    aplicar(e, id, a, ctx) {
      const x = (a ?? {}) as { t?: string; q?: unknown; id?: unknown; nombre?: unknown; tematica?: unknown; n?: unknown; si?: unknown; etiquetas?: unknown; texto?: unknown }
      if (!e.jugadores.some((j) => j.id === id)) return e
      if (e.piensa === id) {
        if (x.t === 'tematica' && e.fase === 'pensando') {
          const t = limpiarTematica(ctx.datos, x.tematica)
          return t ? { ...e, fase: 'jugando', tematica: t } : e
        }
        // Las de la lista las contesta la app; el jugador solo contesta lo que está pendiente o corrige las libres.
        if (x.t === 'responder' && (e.tematica?.tipo === 'libre' || e.dichos.some((d) => d.n === x.n && d.respuesta === 'duda'))) return responder(e, x.n, x.si ? 'si' : 'no')
        return x.t === 'juzgar' ? juzgar(e, x.n, x.si === true) : e
      }
      if (e.fase !== 'jugando' || leToca(e)?.id !== id) return e
      if (x.t === 'buscar') {
        const q = typeof x.q === 'string' ? x.q.slice(0, 40) : ''
        return (e.busca[id] ?? '') === q ? e : { ...e, busca: { ...e.busca, [id]: q } }
      }
      if (x.t === 'decir') return decir(e, x, nombreDe(e, id), ctx)
      return x.t === 'adivinar' ? adivinar(e, x, id, ctx) : e
    },
  },
  control: (e, ctx): VistaTorresControl => {
    const oculta = e.presentadorJuega && e.fase !== 'fin'
    const { tematica, recientes: _r, busca: _b, ...resto } = e
    return {
      ...resto,
      oculta,
      tipo: tematica?.tipo ?? null,
      texto: tematica && !oculta ? textoTematica(ctx.datos, tematica) : null,
      adivinan: adivinan(e),
      toca: leToca(e)?.id ?? null,
      esperando: esperando(e),
      disponibles: elegibles(ctx.datos, e.seleccion).length,
      hayTematica: e.piensa !== 'app' || hayTematica(ctx.datos, e.seleccion, e.doble),
      otros: otrosQueEntran(e, ctx),
      clasificacion: clasificacion(e),
    }
  },
  publica: (e, ctx): VistaTorresPublica => ({
    fase: e.fase,
    quienPiensa: e.piensa === 'app' ? 'La app' : e.piensa === PRESENTADOR ? 'El presentador' : nombreDe(e, e.piensa),
    turno: e.fase === 'jugando' ? (leToca(e)?.nombre ?? null) : null,
    tematica: e.tematica && (e.verTematica || e.fase === 'fin') ? textoTematica(ctx.datos, e.tematica) : null,
    doble: e.tematica?.tipo === 'lista' && e.tematica.etiquetas.length > 1,
    dichos: e.dichos,
    intento: e.intentos.at(-1) ?? null,
    ganador: e.ganador,
    otros: otrosQueEntran(e, ctx),
    puntos: clasificacion(e).slice(0, 5),
  }),
})

export type Punto = { nombre: string; puntos: number }
export type VistaTorresJugador = {
  fase: EstadoTorres['fase']
  enPartida: boolean
  pienso: boolean
  quienPiensa: string
  meToca: boolean
  turno: string | null
  tipo: Tematica['tipo'] | null
  partes: number
  tematica: string | null
  dichos: Dicho[]
  intentos: Intento[]
  ganador: string | null
  esperando: boolean
  busca: string
  encontrados: { id: string; nombre: string; anime: string }[]
  animes: { id: string; nombre: string }[]
  otros: string[]
  puntos: Punto[]
}
export type VistaTorresControl = Omit<EstadoTorres, 'tematica' | 'recientes' | 'busca'> & {
  oculta: boolean
  tipo: Tematica['tipo'] | null
  texto: string | null
  adivinan: { id: string; nombre: string }[]
  toca: string | null
  esperando: boolean
  disponibles: number
  hayTematica: boolean
  otros: string[]
  clasificacion: Punto[]
}
export type VistaTorresPublica = {
  fase: EstadoTorres['fase']
  quienPiensa: string
  turno: string | null
  tematica: string | null
  doble: boolean
  dichos: Dicho[]
  intento: Intento | null
  ganador: string | null
  otros: string[]
  puntos: Punto[]
}
