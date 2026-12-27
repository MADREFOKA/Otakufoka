/**
 * Adivina el personaje (como el juego de la frente): cada jugador tiene un personaje al azar que no conoce; en su
 * móvil ve los de los demás y, haciendo preguntas de sí o no, tiene que adivinar el suyo.
 * - Cada móvil puede ocultar los personajes de los demás que ya se han acertado (solo en su pantalla).
 * - Cada jugador pulsa «¡Lo he acertado!» cuando adivina el suyo; queda el orden en que lo han acertado.
 */
import { definirJuego, type Contexto } from '../juego'
import { mini, ponerImagen, sinImagen, type AccionImagenes, type Mini } from './mini'
import { apuntarRecientes, describir, elegibles, limpiarSeleccion, SELECCION, sinRepetir, type AccionSeleccion, type Seleccion } from './seleccion'

export const MIN_ADIVINA = 2
export const MAX_ADIVINA = 16

export type JugadorAdivina = { id: string; nombre: string; personaje: Mini; acertado: number | null; ocultos: number[] }

export type EstadoAdivina = {
  fase: 'lobby' | 'jugando' | 'fin'
  seleccion: Seleccion
  /** Ids que han salido hace poco. */
  recientes: string[]
  jugadores: JugadorAdivina[]
  /** Orden en que van acertando (para el siguiente número). */
  aciertos: number
  turno: number | null
  /** OBS enseña los personajes de todos (el público los ve). */
  verPersonajes: boolean
  /** El presentador también juega: el panel no enseña los personajes. */
  presentadorJuega: boolean
}

export type AccionAdivina =
  | AccionSeleccion
  | { t: 'empezar' }
  | { t: 'otro'; i: number }
  | { t: 'acertado'; i: number; si: boolean }
  | { t: 'turno'; i: number | null }
  | { t: 'siguienteTurno' }
  | { t: 'terminar' }
  | { t: 'lobby' }
  | { t: 'verPersonajes'; ver: boolean }
  | { t: 'presentadorJuega'; si: boolean }
  | AccionImagenes

/** Personajes distintos al azar, de los elegidos para jugar (y sin repetir los de hace poco, si hay bastantes). */
function sacar(ctx: Contexto, e: EstadoAdivina, n: number, evitar: string[] = []): Mini[] {
  const a = [...sinRepetir(elegibles(ctx.datos, e.seleccion).filter((p) => !evitar.includes(p.id)), e.recientes, n)]
  const r: Mini[] = []
  while (r.length < n && a.length) r.push(mini(a.splice(Math.floor(ctx.azar() * a.length), 1)[0]))
  return r
}

const quedan = (e: EstadoAdivina) => e.jugadores.map((_, i) => i).filter((i) => e.jugadores[i].acertado === null)
const terminar = (e: EstadoAdivina): EstadoAdivina => (quedan(e).length === 0 ? { ...e, fase: 'fin', turno: null } : e)

const inicial = (): EstadoAdivina => ({ fase: 'lobby', seleccion: SELECCION, recientes: [], jugadores: [], aciertos: 0, turno: null, verPersonajes: true, presentadorJuega: false })

export const adivina = definirJuego<EstadoAdivina, AccionAdivina>({
  id: 'adivina',
  nombre: 'Adivina el personaje',
  descripcion: 'Cada uno ve el personaje de los demás en el móvil, menos el suyo, y tiene que adivinarlo.',
  inicial,
  recuperar: (g) => ({ ...inicial(), ...g, seleccion: limpiarSeleccion(g.seleccion ?? { dificultad: (g as { dificultad?: unknown }).dificultad }) }),
  reiniciar: (e) => ({ ...inicial(), seleccion: e.seleccion, recientes: e.recientes, verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega }),
  aplicar(e, a, ctx) {
    switch (a.t) {
      case 'seleccion':
        return e.fase === 'jugando' ? e : { ...e, seleccion: limpiarSeleccion(a.seleccion, e.seleccion) }
      case 'empezar': {
        if (e.fase === 'jugando') return e
        const sala = ctx.sala.jugadores.filter((j) => j.conectado).slice(0, MAX_ADIVINA)
        if (sala.length < MIN_ADIVINA) return e
        const ps = sacar(ctx, e, sala.length)
        if (ps.length < sala.length) return e
        return {
          ...e, fase: 'jugando', aciertos: 0, turno: 0, recientes: apuntarRecientes(e.recientes, ps.map((p) => p.id)),
          jugadores: sala.map((j, i) => ({ id: j.id, nombre: j.nombre, personaje: ps[i], acertado: null, ocultos: [] })),
        }
      }
      case 'otro': {
        // Cambiar el personaje de alguien (si nadie lo conoce, por ejemplo).
        const i = Number(a.i)
        const j = e.jugadores[i]
        if (e.fase !== 'jugando' || !j) return e
        const [p] = sacar(ctx, e, 1, e.jugadores.map((x) => x.personaje.id))
        if (!p) return e
        return { ...e, recientes: apuntarRecientes(e.recientes, [p.id]), jugadores: e.jugadores.map((x, k) => (k === i ? { ...x, personaje: p, acertado: null } : x)) }
      }
      case 'acertado': {
        const i = Number(a.i)
        const j = e.jugadores[i]
        if (e.fase === 'lobby' || !j || (j.acertado !== null) === !!a.si) return e
        const jugadores = e.jugadores.map((x, k) => (k === i ? { ...x, acertado: a.si ? e.aciertos + 1 : null } : x))
        return terminar({ ...e, fase: 'jugando', jugadores, aciertos: a.si ? e.aciertos + 1 : e.aciertos })
      }
      case 'turno': {
        if (e.fase !== 'jugando') return e
        const i = a.i === null ? null : Number(a.i)
        return i === null || (i >= 0 && i < e.jugadores.length) ? { ...e, turno: i } : e
      }
      case 'siguienteTurno': {
        const q = quedan(e)
        if (e.fase !== 'jugando' || !q.length) return e
        const t = q.find((i) => i > (e.turno ?? -1)) ?? q[0]
        return { ...e, turno: t }
      }
      case 'terminar':
        return e.fase === 'jugando' ? { ...e, fase: 'fin', turno: null } : e
      case 'lobby':
        return e.fase === 'lobby' ? e : { ...inicial(), seleccion: e.seleccion, recientes: e.recientes, verPersonajes: e.verPersonajes, presentadorJuega: e.presentadorJuega }
      case 'presentadorJuega':
        // Si juega, OBS deja de enseñar los personajes (si no, los vería en la vista previa o en el directo).
        return e.presentadorJuega === !!a.si ? e : { ...e, presentadorJuega: !!a.si, verPersonajes: a.si ? false : e.verPersonajes }
      case 'verPersonajes':
        return e.verPersonajes === !!a.ver ? e : { ...e, verPersonajes: !!a.ver }
      case 'imagenes':
        return { ...e, jugadores: e.jugadores.map((j) => ({ ...j, personaje: ponerImagen(j.personaje, a.mapa) })) }
      default:
        return e
    }
  },
  efectos: (antes, despues) => {
    const ids = sinImagen(antes.jugadores.map((j) => j.personaje), despues.jugadores.map((j) => j.personaje))
    return ids.length ? [{ t: 'imagenes', ids }] : []
  },
  jugador: {
    vista: (e, id, ctx): VistaAdivinaJugador => {
      const yo = e.jugadores.findIndex((j) => j.id === id)
      const mio = e.jugadores[yo]
      return {
        fase: e.fase,
        tema: describir(ctx.datos, e.seleccion),
        enPartida: yo >= 0,
        yo,
        acertado: mio?.acertado ?? null,
        // El suyo solo se ve al acertarlo o al terminar.
        miPersonaje: mio && (mio.acertado !== null || e.fase === 'fin') ? mio.personaje : null,
        turno: e.turno,
        otros: e.jugadores.map((j, i) =>
          i === yo
            ? { nombre: j.nombre, personaje: null, acertado: j.acertado, oculto: false, yo: true }
            : { nombre: j.nombre, personaje: j.personaje, acertado: j.acertado, oculto: !!mio?.ocultos.includes(i), yo: false },
        ),
      }
    },
    aplicar(e, id, a) {
      const x = a as { t?: string; i?: number; si?: boolean }
      const yo = e.jugadores.findIndex((j) => j.id === id)
      if (yo < 0 || e.fase === 'lobby') return e
      if (x?.t === 'acertado') {
        const si = x.si !== false
        const j = e.jugadores[yo]
        if ((j.acertado !== null) === si) return e
        const jugadores = e.jugadores.map((y, k) => (k === yo ? { ...y, acertado: si ? e.aciertos + 1 : null } : y))
        return terminar({ ...e, fase: 'jugando', jugadores, aciertos: si ? e.aciertos + 1 : e.aciertos })
      }
      if (x?.t === 'ocultar') {
        const i = Number(x.i)
        if (!(i >= 0 && i < e.jugadores.length) || i === yo) return e
        const j = e.jugadores[yo]
        const ocultos = x.si === false ? j.ocultos.filter((k) => k !== i) : j.ocultos.includes(i) ? j.ocultos : [...j.ocultos, i]
        if (ocultos.length === j.ocultos.length && ocultos.every((k, n) => k === j.ocultos[n])) return e
        return { ...e, jugadores: e.jugadores.map((y, k) => (k === yo ? { ...y, ocultos } : y)) }
      }
      return e
    },
  },
  control: (e, ctx): VistaAdivinaControl => ({
    ...e,
    // Si el presentador juega, no ve ningún personaje hasta que se acierta o termina.
    jugadores: e.jugadores.map((j) => (e.presentadorJuega && j.acertado === null && e.fase !== 'fin' ? { ...j, personaje: { id: '', nombre: '???', imagen: null }, ocultos: [] } : { ...j, ocultos: [] })),
    disponibles: elegibles(ctx.datos, e.seleccion).length,
    recientes: [],
    conectados: ctx.sala.jugadores.filter((j) => j.conectado).length,
  }),
  publica: (e): VistaAdivinaPublica => ({
    fase: e.fase,
    turno: e.turno,
    jugadores: e.jugadores.map((j) => ({
      nombre: j.nombre,
      acertado: j.acertado,
      personaje: e.verPersonajes || j.acertado !== null || e.fase === 'fin' ? j.personaje : null,
    })),
  }),
})

export type VistaAdivinaJugador = {
  fase: EstadoAdivina['fase']
  /** De qué personajes se juega («» si no se ha limitado). */
  tema: string
  enPartida: boolean
  yo: number
  acertado: number | null
  miPersonaje: Mini | null
  turno: number | null
  otros: { nombre: string; personaje: Mini | null; acertado: number | null; oculto: boolean; yo: boolean }[]
}
export type VistaAdivinaControl = EstadoAdivina & { disponibles: number; conectados: number }
export type VistaAdivinaPublica = {
  fase: EstadoAdivina['fase']
  turno: number | null
  jugadores: { nombre: string; acertado: number | null; personaje: Mini | null }[]
}
