/**
 * El impostor, con la sala de móviles. Todos reciben el mismo personaje menos el impostor (o los dos), que recibe
 * una pista o un personaje parecido. Por turnos dicen algo del personaje; luego votan desde el móvil a quién
 * echan. Ganan los inocentes si echan a todos los impostores; ganan los impostores si igualan a los inocentes.
 * Las reglas son las del impostor de Fokagames (la web). Aquí la app es la anfitriona: cada móvil recibe solo
 * su carta y OBS solo lo público.
 */
import type { MensajeChat } from '../chat'
import { normalizar } from '../texto'
import { contarEtiquetas, etiquetas, textoPista } from '../campos'
import type { Anime, Personaje } from '../datos'
import { definirJuego, type Contexto } from '../juego'
import { mini, ponerImagen, sinImagen, type AccionImagenes, type Mini } from './mini'
import { apuntarRecientes, describir, elegibles, limpiarSeleccion, SELECCION, sinRepetir, type AccionSeleccion, type Seleccion } from './seleccion'

export const MIN_IMPOSTOR = 3
export const MAX_IMPOSTOR = 12
/** Con menos personajes no hay juego: se adivinaría a la primera. */
export const MIN_PERSONAJES = 4

export type Carta = { impostor: boolean; personaje: Mini | null; pista: string | null }
/** El parecido es del mismo anime, de otro o da igual. */
export type ParecidoDe = 'mismo' | 'otro' | 'igual'
export type ConfigImpostor = { impostores: 1 | 2; tipo: 'pista' | 'parecido'; parecidoDe: ParecidoDe }
export type Resultado = { expulsado: number | null; empatados?: number[]; eraImpostor?: boolean }

export type EstadoImpostor = {
  fase: 'lobby' | 'ronda' | 'votar' | 'resultado'
  config: ConfigImpostor
  seleccion: Seleccion
  /** Ids que han salido hace poco. */
  recientes: string[]
  partida: number
  ronda: number
  /** Jugadores de la partida (se fijan al empezar; los de la sala que entren luego esperan a la siguiente). */
  jugadores: { id: string; nombre: string }[]
  cartas: Carta[]
  impostores: number[]
  secreto: Mini | null
  expulsados: number[]
  votos: (number | null)[]
  ultimo: Resultado | null
  ganan: 'inocentes' | 'impostores' | null
  habla: number
  /** El chat también opina quién es el impostor (no cuenta para la partida). */
  votaChat: boolean
  /** Persona del chat → jugador. Vale el último voto de cada una. */
  votosChat: Record<string, number>
  /** El presentador puede mirar las cartas en el panel (si no juega). */
  verCartas: boolean
}

export type AccionImpostor =
  | { t: 'config'; config: Partial<ConfigImpostor> }
  | { t: 'empezar' }
  | { t: 'votar' }
  | { t: 'recuento' }
  | { t: 'siguiente' }
  | { t: 'otra' }
  | { t: 'lobby' }
  | { t: 'verCartas'; ver: boolean }
  | { t: 'votaChat'; si: boolean }
  | AccionImagenes
  | AccionSeleccion

export const impostoresPosibles = (n: number) => (n >= 6 ? 2 : 1)
const vivos = (e: EstadoImpostor) => e.jugadores.map((_, i) => i).filter((i) => !e.expulsados.includes(i))

function barajar<T>(l: T[], r: () => number) {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Personaje parecido: el que comparte más datos, y los raros pesan más (compartir «rayo» une más que «humano»).
 * Se saca al azar entre los más parecidos, para que no salga siempre el mismo.
 */
export function parecido(p: Personaje, personajes: Personaje[], de: ParecidoDe, r: () => number): Personaje {
  const otros = personajes.filter((q) => q.id !== p.id && q.nombre !== p.nombre)
  const delTipo = de === 'igual' ? otros : otros.filter((q) => (q.anime === p.anime) === (de === 'mismo'))
  const pool = delTipo.length ? delTipo : otros
  const n = contarEtiquetas(personajes)
  const suyas = new Set(etiquetas(p))
  const puntos = (q: Personaje) => etiquetas(q).reduce((s, e) => (suyas.has(e) ? s + Math.log(personajes.length / n.get(e)!) : s), 0)
  const orden = pool.map((q) => ({ q, s: puntos(q) })).sort((a, b) => b.s - a.s).slice(0, 4)
  return orden[Math.floor(r() * orden.length)]?.q ?? p
}

const frase = (l: string[]) => {
  const t = l.join(' y ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/**
 * Pista para el impostor: uno o dos datos que comparten unos pocos personajes de los que pueden salir. Nunca dice
 * el anime si hay otra cosa que decir.
 */
export function pistaImpostor(p: Personaje, personajes: Personaje[], animes: Anime[], r: () => number): string {
  const utiles = etiquetas(p).flatMap((e) => (textoPista(e) ? [{ e, t: textoPista(e)! }] : []))
  const tienen = personajes.map((q) => new Set(etiquetas(q)))
  const combinaciones = [...utiles.map((x) => [x]), ...utiles.flatMap((x, i) => utiles.slice(i + 1).map((y) => [x, y]))]
  const opciones = combinaciones.map((l) => ({ texto: frase(l.map((x) => x.t)), n: tienen.filter((s) => l.every((x) => s.has(x.e))).length }))
  // Que la compartan entre 3 y el 5 %; si no hay, la que menos personajes señale sin delatarlo del todo.
  const buenas = opciones.filter((o) => o.n >= 3 && o.n <= Math.max(4, personajes.length * 0.05))
  if (buenas.length) return buenas[Math.floor(r() * buenas.length)].texto
  const resto = opciones.sort((a, b) => Number(a.n < 2) - Number(b.n < 2) || a.n - b.n)[0]
  const anime = animes.find((a) => a.id === p.anime)?.nombre
  return resto?.texto ?? (anime ? `Sale en ${anime}` : 'Sin pista: improvisa')
}

function repartir(e: EstadoImpostor, ctx: Contexto): EstadoImpostor {
  const n = e.jugadores.length
  const r = ctx.azar
  const base = elegibles(ctx.datos, e.seleccion)
  if (base.length < MIN_PERSONAJES) return e
  const nuevos = sinRepetir(base, e.recientes, 1)
  const secreto = nuevos[Math.floor(r() * nuevos.length)]
  const cuantos = Math.min(e.config.impostores, impostoresPosibles(n))
  const impostores = barajar([...Array(n).keys()], r).slice(0, cuantos).sort((a, b) => a - b)
  const otro = parecido(secreto, base, e.config.parecidoDe, r)
  const pista = pistaImpostor(secreto, base, ctx.datos.animes, r)
  const cartas = [...Array(n).keys()].map(
    (i): Carta =>
      !impostores.includes(i)
        ? { impostor: false, personaje: mini(secreto), pista: null }
        : e.config.tipo === 'pista'
          ? { impostor: true, personaje: null, pista }
          : { impostor: true, personaje: mini(otro), pista: null },
  )
  return {
    ...e, fase: 'ronda', partida: e.partida + 1, ronda: 1, cartas, impostores, secreto: mini(secreto), expulsados: [],
    votos: Array(n).fill(null), votosChat: {}, ultimo: null, ganan: null, habla: Math.floor(r() * n),
    recientes: apuntarRecientes(e.recientes, [secreto.id]),
  }
}

/** El más votado sale; si hay empate en cabeza, no sale nadie. */
export function recuento(votos: number[]): Resultado {
  const c = new Map<number, number>()
  for (const v of votos) c.set(v, (c.get(v) ?? 0) + 1)
  const max = Math.max(...c.values())
  const top = [...c.entries()].filter(([, k]) => k === max).map(([i]) => i)
  return top.length === 1 ? { expulsado: top[0] } : { expulsado: null, empatados: top.sort((a, b) => a - b) }
}

function contar(e: EstadoImpostor): EstadoImpostor {
  const votos = vivos(e).map((i) => e.votos[i]).filter((x): x is number => x !== null)
  if (!votos.length) return e
  const r = recuento(votos)
  if (r.expulsado !== null) r.eraImpostor = e.impostores.includes(r.expulsado)
  const expulsados = r.expulsado === null ? e.expulsados : [...e.expulsados, r.expulsado]
  const quedan = e.jugadores.map((_, i) => i).filter((i) => !expulsados.includes(i))
  const imp = quedan.filter((i) => e.impostores.includes(i)).length
  const ganan = imp === 0 ? 'inocentes' : quedan.length - imp <= imp ? 'impostores' : null
  // Si sigue la partida, los votos del chat al que sale ya no valen (al acabar se dejan, para ver si acertó).
  const votosChat = ganan ? e.votosChat : Object.fromEntries(Object.entries(e.votosChat).filter(([, i]) => !expulsados.includes(i)))
  return { ...e, fase: 'resultado', expulsados, ultimo: r, ganan, votosChat }
}

const conectado = (ctx: Contexto, id: string) => !!ctx.sala.jugadores.find((j) => j.id === id)?.conectado
/** Votan todos los que siguen y están conectados. */
const todosVotaron = (e: EstadoImpostor, ctx: Contexto) => vivos(e).every((i) => e.votos[i] !== null || !conectado(ctx, e.jugadores[i].id))

/** El siguiente que habla (entre los que siguen en juego). */
const siguienteHabla = (e: EstadoImpostor, desde: number) => {
  const v = vivos(e)
  return v.find((i) => i > desde) ?? v[0] ?? 0
}

/** «3», «!3», «!voto 3» o el nombre del jugador → su índice, o null. */
export function leerVotoChat(texto: string, nombres: string[]): number | null {
  const t = normalizar(texto).replace(/^voto /, '')
  if (/^\d{1,2}$/.test(t)) {
    const i = Number(t) - 1
    return i >= 0 && i < nombres.length ? i : null
  }
  const i = t ? nombres.findIndex((n) => normalizar(n) === t) : -1
  return i >= 0 ? i : null
}

/** Lo que opina el chat, sin decir quién ha votado a quién. */
export type OpinionChat = {
  votos: number[]
  total: number
  /** Al acabar: si el más votado por el chat era impostor (null si no votó nadie o hay empate). */
  acierto: boolean | null
}

export function opinionChat(e: EstadoImpostor): OpinionChat | null {
  if (!e.votaChat || e.fase === 'lobby') return null
  const votos = e.jugadores.map(() => 0)
  for (const i of Object.values(e.votosChat)) if (i in votos) votos[i]++
  const total = votos.reduce((a, b) => a + b, 0)
  const max = Math.max(...votos)
  const top = votos.flatMap((n, i) => (n === max ? [i] : []))
  return { votos, total, acierto: e.ganan && total && top.length === 1 ? e.impostores.includes(top[0]) : null }
}

const inicial = (): EstadoImpostor => ({
  fase: 'lobby', config: { impostores: 1, tipo: 'pista', parecidoDe: 'igual' }, seleccion: SELECCION, recientes: [], partida: 0, ronda: 1, jugadores: [], cartas: [], impostores: [],
  secreto: null, expulsados: [], votos: [], ultimo: null, ganan: null, habla: 0, votaChat: false, votosChat: {}, verCartas: false,
})

export const impostor = definirJuego<EstadoImpostor, AccionImpostor>({
  id: 'impostor',
  nombre: 'El impostor',
  descripcion: 'Cartas privadas en el móvil; OBS ve solo lo público.',
  inicial,
  recuperar: (g) => {
    const antes = (g.config as { dificultad?: unknown } | undefined)?.dificultad
    const { impostores, tipo, parecidoDe } = { ...inicial().config, ...g.config }
    return { ...inicial(), ...g, config: { impostores, tipo, parecidoDe }, seleccion: limpiarSeleccion(g.seleccion ?? { dificultad: antes }) }
  },
  reiniciar: (e) => ({ ...inicial(), config: e.config, seleccion: e.seleccion, recientes: e.recientes, votaChat: e.votaChat }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'config': {
        if (e.fase !== 'lobby' && !e.ganan) return e
        const c = a.config ?? {}
        const config: ConfigImpostor = {
          impostores: c.impostores === 2 ? 2 : c.impostores === 1 ? 1 : e.config.impostores,
          tipo: c.tipo === 'parecido' || c.tipo === 'pista' ? c.tipo : e.config.tipo,
          parecidoDe: c.parecidoDe === 'mismo' || c.parecidoDe === 'otro' || c.parecidoDe === 'igual' ? c.parecidoDe : e.config.parecidoDe,
        }
        return { ...e, config }
      }
      case 'seleccion':
        return e.fase === 'lobby' || e.ganan ? { ...e, seleccion: limpiarSeleccion(a.seleccion, e.seleccion) } : e
      case 'empezar':
      case 'otra': {
        if (a.t === 'empezar' ? e.fase !== 'lobby' : !(e.fase === 'resultado' && e.ganan)) return e
        // Juegan los que están conectados ahora en la sala.
        const jugadores = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_IMPOSTOR).map(({ id, nombre }) => ({ id, nombre }))
        if (jugadores.length < MIN_IMPOSTOR) return e
        return repartir({ ...e, jugadores }, ctx)
      }
      case 'votar':
        return e.fase === 'ronda' ? { ...e, fase: 'votar', votos: Array(e.jugadores.length).fill(null) } : e
      case 'recuento':
        return e.fase === 'votar' ? contar(e) : e
      case 'siguiente':
        return e.fase === 'resultado' && !e.ganan ? { ...e, fase: 'ronda', ronda: e.ronda + 1, ultimo: null, habla: siguienteHabla(e, e.habla) } : e
      case 'lobby':
        return e.fase === 'lobby' ? e : { ...inicial(), config: e.config, seleccion: e.seleccion, recientes: e.recientes, votaChat: e.votaChat, partida: e.partida }
      case 'votaChat':
        return e.votaChat === !!a.si ? e : { ...e, votaChat: !!a.si }
      case 'verCartas':
        return e.verCartas === !!a.ver ? e : { ...e, verCartas: !!a.ver }
      case 'imagenes':
        return { ...e, secreto: ponerImagen(e.secreto, a.mapa), cartas: e.cartas.map((c) => ({ ...c, personaje: ponerImagen(c.personaje, a.mapa) })) }
      default:
        return e
    }
  },
  // Desde que se reparte hasta que se cuentan los votos de la ronda. A los que ya han echado no se les vota.
  chat(e, m: MensajeChat) {
    if (!e.votaChat || (e.fase !== 'ronda' && e.fase !== 'votar')) return e
    const i = leerVotoChat(m.texto, e.jugadores.map((j) => j.nombre))
    const quien = `${m.plataforma}:${m.usuarioId}`
    if (i === null || e.expulsados.includes(i) || e.votosChat[quien] === i) return e
    return { ...e, votosChat: { ...e.votosChat, [quien]: i } }
  },
  efectos: (antes, despues) => {
    if (antes.partida === despues.partida) return []
    const ids = sinImagen([], [despues.secreto, ...despues.cartas.map((c) => c.personaje)])
    return ids.length ? [{ t: 'imagenes', ids }] : []
  },
  jugador: {
    vista: (e, id, ctx): VistaImpostorJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const fin = e.fase === 'resultado' && !!e.ganan
      return {
        fase: e.fase,
        tema: describir(ctx.datos, e.seleccion),
        enPartida: yo >= 0,
        yo,
        carta: e.fase !== 'lobby' && yo >= 0 ? e.cartas[yo] ?? null : null,
        fuera: e.expulsados.includes(yo),
        jugadores: e.jugadores.map((j, i) => ({ nombre: j.nombre, fuera: e.expulsados.includes(i), votado: e.votos[i] !== null && e.votos[i] !== undefined })),
        miVoto: yo >= 0 ? (e.votos[yo] ?? null) : null,
        ronda: e.ronda,
        habla: e.fase === 'lobby' ? null : e.habla,
        ultimo: e.ultimo,
        ganan: e.ganan,
        solucion: fin ? { impostores: e.impostores, secreto: e.secreto } : null,
      }
    },
    aplicar(e, id, a, ctx) {
      const x = a as { t?: string; a?: number }
      if (x?.t !== 'voto' || e.fase !== 'votar') return e
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const v = vivos(e)
      const objetivo = Number(x.a)
      if (!v.includes(yo) || !v.includes(objetivo) || objetivo === yo) return e
      const t = { ...e, votos: e.votos.map((y, i) => (i === yo ? objetivo : y)) }
      return todosVotaron(t, ctx) ? contar(t) : t
    },
  },
  control: (e, ctx): VistaImpostorControl => ({
    ...e,
    cartas: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.cartas : [],
    impostores: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.impostores : [],
    secreto: e.verCartas || (e.fase === 'resultado' && !!e.ganan) ? e.secreto : null,
    votado: e.votos.map((x) => x !== null && x !== undefined),
    votos: [],
    votosChat: {},
    chat: opinionChat(e),
    disponibles: elegibles(ctx.datos, e.seleccion).length,
    recientes: [],
    conectados: ctx.sala.jugadores.filter((j) => j.conectado).length,
    maxImpostores: impostoresPosibles(Math.max(ctx.sala.jugadores.filter((j) => j.conectado).length, e.jugadores.length)),
  }),
  publica: (e): VistaImpostorPublica => {
    const fin = e.fase === 'resultado' && !!e.ganan
    return {
      fase: e.fase,
      ronda: e.ronda,
      jugadores: e.jugadores.map((j, i) => ({
        nombre: j.nombre,
        fuera: e.expulsados.includes(i),
        votado: e.fase === 'votar' && e.votos[i] !== null && e.votos[i] !== undefined,
        impostor: fin ? e.impostores.includes(i) : null,
      })),
      habla: e.fase === 'ronda' ? e.habla : null,
      ultimo: e.fase === 'resultado' ? e.ultimo : null,
      ganan: e.ganan,
      secreto: fin ? e.secreto : null,
      chat: opinionChat(e),
    }
  },
})

export type VistaImpostorJugador = {
  fase: EstadoImpostor['fase']
  /** De qué personajes se juega («» si no se ha limitado). */
  tema: string
  enPartida: boolean
  yo: number
  carta: Carta | null
  fuera: boolean
  jugadores: { nombre: string; fuera: boolean; votado: boolean }[]
  miVoto: number | null
  ronda: number
  habla: number | null
  ultimo: Resultado | null
  ganan: EstadoImpostor['ganan']
  solucion: { impostores: number[]; secreto: Mini | null } | null
}

export type VistaImpostorControl = Omit<EstadoImpostor, 'votos'> & { votos: []; chat: OpinionChat | null; votado: boolean[]; disponibles: number; conectados: number; maxImpostores: number }

export type VistaImpostorPublica = {
  fase: EstadoImpostor['fase']
  ronda: number
  jugadores: { nombre: string; fuera: boolean; votado: boolean; impostor: boolean | null }[]
  habla: number | null
  ultimo: Resultado | null
  ganan: EstadoImpostor['ganan']
  secreto: Mini | null
  /** null si el chat no vota. */
  chat: OpinionChat | null
}
