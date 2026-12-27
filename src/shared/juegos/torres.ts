/**
 * Las torres: dos equipos (o uno contra uno), cada uno con su torre. El rival piensa la temática secreta de tu torre
 * («rubios», «usan espada», «los que cocinan bien»…). Por turnos, cada equipo dice un personaje: si cumple, sube a su
 * torre; si no, se queda fuera. En su turno, un equipo también puede decir la temática: si acierta, punto y ronda
 * nueva; si falla, pierde el turno.
 *
 * Las temáticas también las puede poner la app. Si son de la lista (campos.ts o un anime), la app contesta sola; si
 * son libres, contesta quien las pensó. Se juega con móviles o a viva voz, y el presentador puede hacerlo todo.
 */
import { CAMPOS, contarEtiquetas, etiquetas, nombreValor, textoPista, valoresDe, type IdCampo } from '../campos'
import type { Datos, Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'
import type { EstadoSala } from '../sala'
import { normalizar } from '../texto'
import { mini, ponerImagen, sinImagen, type AccionImagenes, type Mini } from './mini'
import { elegibles, limpiarSeleccion, SELECCION, type AccionSeleccion, type Seleccion } from './seleccion'

export const MAX_TORRES = 16
/** Para que la app elija una temática tienen que cumplirla al menos estos. */
export const MIN_CUMPLEN = 6

/** `lista`: una o dos etiquetas («pelo:rubio», «anime:naruto»), y tienen que cumplirse todas. */
export type Tematica = { tipo: 'lista'; etiquetas: string[] } | { tipo: 'libre'; texto: string }
/** «duda»: la app no tiene ese dato del personaje. */
export type Respuesta = 'si' | 'no' | 'duda'
export type Dicho = { n: number; personaje: Mini; quien: string; respuesta: Respuesta | null }
export type Intento = { n: number; quien: string; texto: string; bien: boolean | null; /** partes acertadas de una temática doble */ partes?: number }
export type Equipo = 0 | 1
/** La torre de un equipo: la que tiene que adivinar él (la temática la ha pensado el otro). */
export type Torre = { tematica: Tematica | null; dichos: Dicho[]; intentos: Intento[] }

export type EstadoTorres = {
  fase: 'lobby' | 'pensando' | 'jugando' | 'fin'
  /** Quién piensa: cada equipo la del otro, o la app las dos. */
  piensa: 'equipos' | 'app'
  /** La app junta dos datos en vez de uno. */
  doble: boolean
  seleccion: Seleccion
  /** Puntos para ganar (0 = sin límite). */
  meta: number
  /** Nombres puestos a mano (vacío = el del jugador, o «Equipo 1»). */
  nombres: [string, string]
  /** Equipo elegido para cada móvil. Los demás se reparten solos. */
  asignados: Record<string, Equipo>
  /** Los de la partida, fijados al empezar la ronda. */
  equipos: [Jugador[], Jugador[]]
  torres: [Torre, Torre]
  puntos: [number, number]
  turno: Equipo
  /** Quién empezó esta ronda (se alterna). */
  empieza: Equipo
  /** Quién ha acertado esta ronda. */
  ganador: Equipo | null
  /** Quién ha llegado a la meta. */
  campeon: Equipo | null
  /** Temáticas que ha puesto la app hace poco. */
  recientes: string[]
  /** Lo que busca cada jugador en su móvil. */
  busca: Record<string, string>
  /** OBS enseña las temáticas al público. */
  verTematica: boolean
  /** El presentador también juega: el panel no las enseña. */
  presentadorJuega: boolean
}
export type Jugador = { id: string; nombre: string }

export type AccionTorres =
  | { t: 'config'; piensa?: 'equipos' | 'app'; doble?: boolean; meta?: number }
  | { t: 'equipo'; id: string; equipo: Equipo }
  | { t: 'mezclar' }
  | { t: 'nombre'; equipo: Equipo; nombre: string }
  | AccionSeleccion
  | { t: 'empezar' }
  /** La temática de la torre de `torre`, escrita en el panel. */
  | { t: 'tematica'; torre: Equipo; tematica: Tematica }
  /** El presentador apunta lo que dice el equipo que tiene el turno (id de la lista, o nombre suelto). */
  | { t: 'decir'; id?: string; nombre?: string }
  | { t: 'responder'; torre: Equipo; n: number; respuesta: Respuesta }
  | { t: 'juzgar'; torre: Equipo; n: number; bien: boolean }
  /** Un equipo la ha acertado, o ha fallado, de viva voz. */
  | { t: 'acertado'; equipo: Equipo }
  | { t: 'pasar' }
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

const rival = (q: Equipo): Equipo => (q === 0 ? 1 : 0)
const esEquipo = (x: unknown): x is Equipo => x === 0 || x === 1
const vacia = (): Torre => ({ tematica: null, dichos: [], intentos: [] })
const equipoDe = (e: EstadoTorres, id: string): Equipo | null => (e.equipos[0].some((j) => j.id === id) ? 0 : e.equipos[1].some((j) => j.id === id) ? 1 : null)
const numero = (l: { n: number }[]) => (l.at(-1)?.n ?? 0) + 1
const limpio = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')
/** Falta que alguien conteste sí o no. */
const esperando = (t: Torre) => t.dichos.some((d) => d.respuesta === null) || t.intentos.some((i) => i.bien === null)

/** Los móviles conectados, en su equipo; los que no lo tienen elegido van al que tenga menos. */
export function repartir(sala: EstadoSala, asignados: Record<string, Equipo>): [Jugador[], Jugador[]] {
  const r: [Jugador[], Jugador[]] = [[], []]
  const con = sala.jugadores.filter((j) => j.conectado).slice(0, MAX_TORRES).map(({ id, nombre }) => ({ id, nombre }))
  for (const j of con) if (j.id in asignados) r[asignados[j.id]].push(j)
  for (const j of con) if (!(j.id in asignados)) r[r[0].length <= r[1].length ? 0 : 1].push(j)
  return r
}

/** Deja a cada uno donde está, para que mover a uno (o que otro se desconecte) no recoloque a los demás. */
const fijar = (asignados: Record<string, Equipo>, [a, b]: [Jugador[], Jugador[]]): Record<string, Equipo> => ({
  ...asignados, ...Object.fromEntries(a.map((j) => [j.id, 0 as Equipo])), ...Object.fromEntries(b.map((j) => [j.id, 1 as Equipo])),
})

const nombres = (e: EstadoTorres, equipos: [Jugador[], Jugador[]]): [string, string] =>
  ([0, 1] as const).map((q) => e.nombres[q] || (equipos[q].length === 1 ? equipos[q][0].nombre : `Equipo ${q + 1}`)) as [string, string]
/** En la espera, los equipos según la sala de ahora; en la partida, los fijados. */
const equiposDe = (e: EstadoTorres, ctx: Contexto) => (e.fase === 'lobby' ? repartir(ctx.sala, e.asignados) : e.equipos)

const inicial = (): EstadoTorres => ({
  fase: 'lobby', piensa: 'equipos', doble: false, seleccion: { ...SELECCION, dificultad: 5 }, meta: 3, nombres: ['', ''], asignados: {}, equipos: [[], []],
  torres: [vacia(), vacia()], puntos: [0, 0], turno: 0, empieza: 0, ganador: null, campeon: null, recientes: [], busca: {}, verTematica: false, presentadorJuega: false,
})

/** Lo que se mantiene al volver a la espera. */
const conservar = (e: EstadoTorres): EstadoTorres => ({
  ...inicial(), piensa: e.piensa, doble: e.doble, seleccion: e.seleccion, meta: e.meta, nombres: e.nombres, asignados: e.asignados, recientes: e.recientes,
  verTematica: e.verTematica, presentadorJuega: e.presentadorJuega,
})

const conTorre = (e: EstadoTorres, q: Equipo, t: Torre): EstadoTorres => ({ ...e, torres: q === 0 ? [t, e.torres[1]] : [e.torres[0], t] })
const pasarTurno = (e: EstadoTorres): EstadoTorres => ({ ...e, turno: rival(e.turno), busca: {} })
/** Cuando las dos torres tienen temática, empieza la ronda. */
const siListas = (e: EstadoTorres): EstadoTorres => (e.torres.every((t) => t.tematica) ? { ...e, fase: 'jugando' } : e)

function ronda(e: EstadoTorres, ctx: Contexto): EstadoTorres {
  // Quien se haya conectado o cambiado de equipo entre rondas, entra ahora.
  const equipos = repartir(ctx.sala, e.asignados)
  const base: EstadoTorres = { ...e, fase: 'pensando', equipos, asignados: fijar(e.asignados, equipos), torres: [vacia(), vacia()], turno: e.empieza, ganador: null, campeon: null, busca: {} }
  if (e.piensa === 'equipos') return base
  const l = elegibles(ctx.datos, e.seleccion)
  const a = pensar(l, e.doble, e.recientes, ctx.azar)
  const b = a && pensar(l, e.doble, [...e.recientes, a.join('+')], ctx.azar)
  if (!a || !b) return e
  const t = (etiquetas: string[]): Torre => ({ ...vacia(), tematica: { tipo: 'lista', etiquetas } })
  return { ...base, fase: 'jugando', torres: [t(a), t(b)], recientes: [...e.recientes, a.join('+'), b.join('+')].slice(-20) }
}

function decir(e: EstadoTorres, x: { id?: unknown; nombre?: unknown }, quien: string, ctx: Contexto): EstadoTorres {
  const q = e.turno
  const t = e.torres[q]
  if (e.fase !== 'jugando' || !t.tematica || esperando(t)) return e
  const p = typeof x.id === 'string' ? ctx.datos.personajes.find((y) => y.id === x.id) : undefined
  const suelto = limpio(x.nombre, 40)
  // Uno que no está en la lista solo lo puede juzgar una persona.
  if (!p && (!suelto || t.tematica.tipo === 'lista')) return e
  const m: Mini = p ? mini(p) : { id: `suelto:${normalizar(suelto)}`, nombre: suelto, imagen: null }
  if (t.dichos.some((d) => d.personaje.id === m.id)) return e
  const respuesta = p && t.tematica.tipo === 'lista' ? contestar(p, t.tematica.etiquetas) : null
  const r = conTorre({ ...e, busca: {} }, q, { ...t, dichos: [...t.dichos, { n: numero(t.dichos), personaje: m, quien, respuesta }] })
  return respuesta ? pasarTurno(r) : r
}

function responder(e: EstadoTorres, q: Equipo, n: unknown, respuesta: unknown): EstadoTorres {
  const t = e.torres[q]
  const d = t.dichos.find((y) => y.n === n)
  if (e.fase !== 'jugando' || !d || (respuesta !== 'si' && respuesta !== 'no') || d.respuesta === respuesta) return e
  const r = conTorre(e, q, { ...t, dichos: t.dichos.map((y) => (y === d ? { ...y, respuesta } : y)) })
  // Contestar pasa el turno; corregir uno anterior, no.
  return d.respuesta === null ? pasarTurno(r) : r
}

/** Fin de la ronda. `q`: quién se lleva el punto (null = nadie). */
function cerrar(e: EstadoTorres, q: Equipo | null): EstadoTorres {
  const puntos: [number, number] = [e.puntos[0] + (q === 0 ? 1 : 0), e.puntos[1] + (q === 1 ? 1 : 0)]
  // Lo que quedase por contestar ya da igual.
  const torres = e.torres.map((t) => ({ ...t, dichos: t.dichos.filter((d) => d.respuesta !== null), intentos: t.intentos.filter((i) => i.bien !== null) })) as [Torre, Torre]
  return { ...e, fase: 'fin', torres, puntos, ganador: q, campeon: q !== null && e.meta > 0 && puntos[q] >= e.meta ? q : null, busca: {} }
}

/** El equipo del turno dice cuál cree que es. Las de la lista se comprueban solas; las libres las juzga el rival. */
function adivinar(e: EstadoTorres, x: { etiquetas?: unknown; texto?: unknown }, quien: string, ctx: Contexto): EstadoTorres {
  const q = e.turno
  const t = e.torres[q]
  if (e.fase !== 'jugando' || !t.tematica || esperando(t)) return e
  const dice = limpiarTematica(ctx.datos, t.tematica.tipo === 'lista' ? { tipo: 'lista', etiquetas: x.etiquetas } : { tipo: 'libre', texto: x.texto })
  if (!dice) return e
  const intento: Intento = { n: numero(t.intentos), quien, texto: textoTematica(ctx.datos, dice), bien: null }
  if (dice.tipo === 'libre' || t.tematica.tipo === 'libre') return conTorre(e, q, { ...t, intentos: [...t.intentos, intento] })
  const buenas = t.tematica.etiquetas
  const partes = dice.etiquetas.filter((y) => buenas.includes(y)).length
  const bien = partes === buenas.length && dice.etiquetas.length === buenas.length
  const r = conTorre(e, q, { ...t, intentos: [...t.intentos, { ...intento, bien, ...(buenas.length > 1 ? { partes } : {}) }] })
  return bien ? cerrar(r, q) : pasarTurno(r)
}

function juzgar(e: EstadoTorres, q: Equipo, n: unknown, bien: boolean): EstadoTorres {
  const t = e.torres[q]
  const i = t.intentos.find((y) => y.n === n)
  if (e.fase !== 'jugando' || !i || i.bien !== null) return e
  const r = conTorre(e, q, { ...t, intentos: t.intentos.map((y) => (y === i ? { ...y, bien } : y)) })
  return bien ? cerrar(r, q) : pasarTurno(r)
}

function ponerTematica(e: EstadoTorres, q: Equipo, x: unknown, ctx: Contexto): EstadoTorres {
  const t = e.fase === 'pensando' && !e.torres[q].tematica ? limpiarTematica(ctx.datos, x) : null
  return t ? siListas(conTorre(e, q, { ...e.torres[q], tematica: t })) : e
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
const otrosQueEntran = (e: EstadoTorres, q: Equipo, ctx: Contexto) => {
  const { tematica: t, dichos } = e.torres[q]
  if (e.fase !== 'fin' || t?.tipo !== 'lista') return []
  return ctx.datos.personajes.filter((p) => contestar(p, t.etiquetas) === 'si' && !dichos.some((d) => d.personaje.id === p.id)).sort((a, b) => a.dificultad - b.dificultad).slice(0, 4).map((p) => p.nombre)
}

/** Lo de una torre que puede ver todo el mundo; la temática, solo si `ver`. */
function vistaTorre(e: EstadoTorres, q: Equipo, ver: boolean, ctx: Contexto): VistaTorre {
  const t = e.torres[q]
  const eq = equiposDe(e, ctx)
  return {
    equipo: nombres(e, eq)[q],
    jugadores: eq[q].map((j) => j.nombre),
    puntos: e.puntos[q],
    lista: !!t.tematica,
    tipo: t.tematica?.tipo ?? null,
    partes: t.tematica?.tipo === 'lista' ? t.tematica.etiquetas.length : 1,
    tematica: t.tematica && (ver || e.fase === 'fin') ? textoTematica(ctx.datos, t.tematica) : null,
    dichos: t.dichos,
    intento: t.intentos.at(-1) ?? null,
    esperando: esperando(t),
    otros: otrosQueEntran(e, q, ctx),
  }
}
const lasDos = (e: EstadoTorres, ver: (q: Equipo) => boolean, ctx: Contexto) => [vistaTorre(e, 0, ver(0), ctx), vistaTorre(e, 1, ver(1), ctx)] as [VistaTorre, VistaTorre]

export const torres = definirJuego<EstadoTorres, AccionTorres>({
  id: 'torres',
  nombre: 'Las torres',
  descripcion: 'Uno contra uno o por equipos: cada uno dice personajes, ve cuáles suben a su torre y adivina la temática secreta.',
  inicial,
  recuperar: (g) => {
    const e = { ...inicial(), ...g, seleccion: limpiarSeleccion(g.seleccion, inicial().seleccion) }
    return Array.isArray(e.torres) && Array.isArray(e.puntos) && Array.isArray(e.equipos) ? e : inicial()
  },
  reiniciar: conservar,
  aplicar(e, a, ctx) {
    const parado = e.fase === 'lobby' || e.fase === 'fin'
    switch (a.t) {
      case 'config':
        return parado
          ? {
              ...e,
              piensa: a.piensa === 'app' || a.piensa === 'equipos' ? a.piensa : e.piensa,
              doble: typeof a.doble === 'boolean' ? a.doble : e.doble,
              meta: Number.isInteger(a.meta) && a.meta! >= 0 && a.meta! <= 20 ? a.meta! : e.meta,
            }
          : e
      case 'equipo':
        return parado && esEquipo(a.equipo) && typeof a.id === 'string' ? { ...e, asignados: { ...fijar(e.asignados, repartir(ctx.sala, e.asignados)), [a.id]: a.equipo } } : e
      case 'mezclar': {
        if (!parado) return e
        const l = ctx.sala.jugadores.filter((j) => j.conectado).map((j) => ({ id: j.id, k: ctx.azar() })).sort((x, y) => x.k - y.k)
        return { ...e, asignados: Object.fromEntries(l.map((j, i) => [j.id, (i % 2) as Equipo])) }
      }
      case 'nombre':
        return esEquipo(a.equipo) ? { ...e, nombres: (a.equipo === 0 ? [limpio(a.nombre, 24), e.nombres[1]] : [e.nombres[0], limpio(a.nombre, 24)]) as [string, string] } : e
      case 'seleccion':
        return parado ? { ...e, seleccion: limpiarSeleccion(a.seleccion, e.seleccion) } : e
      case 'empezar':
        return e.fase === 'lobby' ? ronda({ ...e, puntos: [0, 0], empieza: ctx.azar() < 0.5 ? 0 : 1 }, ctx) : e
      case 'otra':
        // La siguiente ronda la empieza el otro. Si ya había campeón, se juega otra partida desde cero.
        return e.fase === 'fin' ? ronda({ ...e, empieza: rival(e.empieza), ...(e.campeon !== null ? { puntos: [0, 0] as [number, number] } : {}) }, ctx) : e
      case 'tematica':
        return esEquipo(a.torre) ? ponerTematica(e, a.torre, a.tematica, ctx) : e
      case 'decir':
        return decir(e, a, '', ctx)
      case 'responder':
        return esEquipo(a.torre) ? responder(e, a.torre, a.n, a.respuesta) : e
      case 'juzgar':
        return esEquipo(a.torre) ? juzgar(e, a.torre, a.n, !!a.bien) : e
      case 'acertado':
        return e.fase === 'jugando' && esEquipo(a.equipo) ? cerrar(e, a.equipo) : e
      case 'pasar':
        return e.fase === 'jugando' && !esperando(e.torres[e.turno]) ? pasarTurno(e) : e
      case 'rendirse':
        return e.fase === 'jugando' ? cerrar(e, null) : e
      case 'lobby':
        return e.fase === 'lobby' ? e : conservar(e)
      case 'borrarPuntos':
        return e.puntos.some(Boolean) ? { ...e, puntos: [0, 0], campeon: null } : e
      case 'verTematica':
        return e.presentadorJuega || e.verTematica === !!a.ver ? e : { ...e, verTematica: !!a.ver }
      case 'presentadorJuega':
        // Si juega, OBS no las enseña (las vería en la vista previa).
        return e.presentadorJuega === !!a.si ? e : { ...e, presentadorJuega: !!a.si, verTematica: a.si ? false : e.verTematica }
      case 'imagenes':
        return { ...e, torres: e.torres.map((t) => ({ ...t, dichos: t.dichos.map((d) => ({ ...d, personaje: ponerImagen(d.personaje, a.mapa) })) })) as [Torre, Torre] }
      default:
        return e
    }
  },
  efectos: (antes, despues) => {
    const todos = (e: EstadoTorres) => e.torres.flatMap((t) => t.dichos.map((d) => d.personaje))
    const ids = sinImagen(todos(antes), todos(despues)).filter((i) => !i.startsWith('suelto:'))
    return ids.length ? [{ t: 'imagenes', ids }] : []
  },
  historial: (antes, d, ctx) => {
    // Al ganar la partida; si se juega sin límite, cada ronda acertada.
    if (d.fase !== 'fin' || antes.fase === 'fin' || d.ganador === null || (d.meta > 0 && d.campeon === null)) return null
    const n = nombres(d, d.equipos)
    return { titulo: `${d.meta > 0 ? 'Gana' : 'Acierta'} ${n[d.ganador]}`, detalle: `${n[0]} ${d.puntos[0]} – ${d.puntos[1]} ${n[1]} · última: ${textoTematica(ctx.datos, d.torres[d.ganador].tematica!)}` }
  },
  jugador: {
    vista: (e, id, ctx): VistaTorresJugador => {
      const eq = equiposDe(e, ctx)
      const mio: Equipo | null = eq[0].some((j) => j.id === id) ? 0 : eq[1].some((j) => j.id === id) ? 1 : null
      const juego = e.fase === 'jugando' && mio !== null
      const meToca = juego && e.turno === mio
      return {
        fase: e.fase,
        equipo: mio,
        // Cada uno ve la temática que ha pensado su equipo (la de la torre rival), nunca la de la suya.
        torres: lasDos(e, (q) => e.piensa === 'equipos' && mio !== null && q === rival(mio), ctx),
        turno: e.turno,
        meToca,
        tocaPensar: e.fase === 'pensando' && mio !== null && !e.torres[rival(mio)].tematica,
        ganador: e.ganador,
        campeon: e.campeon,
        meta: e.meta,
        busca: e.busca[id] ?? '',
        encontrados: meToca ? buscarPersonaje(ctx.datos, e.busca[id] ?? '').filter((x) => !e.torres[mio].dichos.some((d) => d.personaje.id === x.id)) : [],
        animes: juego || (e.fase === 'pensando' && mio !== null) ? ctx.datos.animes.map(({ id, nombre }) => ({ id, nombre })) : [],
      }
    },
    aplicar(e, id, a, ctx) {
      const x = (a ?? {}) as { t?: string; q?: unknown; id?: unknown; nombre?: unknown; tematica?: unknown; n?: unknown; si?: unknown; etiquetas?: unknown; texto?: unknown }
      const mio = equipoDe(e, id)
      if (mio === null) return e
      const otra = rival(mio)
      if (x.t === 'tematica') return ponerTematica(e, otra, x.tematica, ctx)
      // De la torre rival: contestar y juzgar, si la ha pensado mi equipo.
      if (e.piensa === 'equipos' && x.t === 'responder') {
        const libre = e.torres[otra].tematica?.tipo === 'libre'
        return libre || e.torres[otra].dichos.some((d) => d.n === x.n && d.respuesta === 'duda') ? responder(e, otra, x.n, x.si ? 'si' : 'no') : e
      }
      if (e.piensa === 'equipos' && x.t === 'juzgar') return juzgar(e, otra, x.n, x.si === true)
      if (e.fase !== 'jugando' || e.turno !== mio) return e
      const quien = e.equipos[mio].find((j) => j.id === id)!.nombre
      if (x.t === 'buscar') {
        const q = typeof x.q === 'string' ? x.q.slice(0, 40) : ''
        return (e.busca[id] ?? '') === q ? e : { ...e, busca: { ...e.busca, [id]: q } }
      }
      if (x.t === 'decir') return decir(e, x, quien, ctx)
      return x.t === 'adivinar' ? adivinar(e, x, quien, ctx) : e
    },
  },
  control: (e, ctx): VistaTorresControl => {
    const eq = equiposDe(e, ctx)
    return {
      fase: e.fase, piensa: e.piensa, doble: e.doble, seleccion: e.seleccion, meta: e.meta, nombres: e.nombres, turno: e.turno, ganador: e.ganador, campeon: e.campeon,
      verTematica: e.verTematica, presentadorJuega: e.presentadorJuega,
      oculta: e.presentadorJuega && e.fase !== 'fin',
      torres: lasDos(e, () => !e.presentadorJuega, ctx),
      equipos: e.fase === 'fin' ? repartir(ctx.sala, e.asignados) : eq,
      disponibles: elegibles(ctx.datos, e.seleccion).length,
      hayTematica: e.piensa !== 'app' || hayTematica(ctx.datos, e.seleccion, e.doble),
    }
  },
  publica: (e, ctx): VistaTorresPublica => ({ fase: e.fase, torres: lasDos(e, () => e.verTematica, ctx), turno: e.turno, ganador: e.ganador, campeon: e.campeon, meta: e.meta }),
})

export type VistaTorre = {
  equipo: string
  jugadores: string[]
  puntos: number
  /** Ya tiene temática. */
  lista: boolean
  tipo: Tematica['tipo'] | null
  partes: number
  tematica: string | null
  dichos: Dicho[]
  intento: Intento | null
  esperando: boolean
  otros: string[]
}
export type VistaTorresPublica = { fase: EstadoTorres['fase']; torres: [VistaTorre, VistaTorre]; turno: Equipo; ganador: Equipo | null; campeon: Equipo | null; meta: number }
export type VistaTorresJugador = VistaTorresPublica & {
  equipo: Equipo | null
  meToca: boolean
  tocaPensar: boolean
  busca: string
  encontrados: { id: string; nombre: string; anime: string }[]
  animes: { id: string; nombre: string }[]
}
export type VistaTorresControl = VistaTorresPublica &
  Pick<EstadoTorres, 'piensa' | 'doble' | 'seleccion' | 'nombres' | 'verTematica' | 'presentadorJuega' | 'equipos'> & { oculta: boolean; disponibles: number; hayTematica: boolean }
