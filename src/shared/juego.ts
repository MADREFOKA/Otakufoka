/** Cómo se define un juego: estado inicial, una función pura que aplica acciones y sus dos vistas. */
import type { AccionChat, MensajeChat } from './chat'
import type { Datos } from './datos'
import type { EstadoSala } from './sala'

export type Contexto = {
  datos: Datos
  /** Milisegundos (Date.now()), para temporizadores. */
  ahora: number
  azar: () => number
  /** Jugadores de la sala de móviles (conectados o no). */
  sala: EstadoSala
}

/**
 * Lo que un juego pide hacer fuera de él al cambiar de estado (los juegos son puros y no tocan nada):
 * un timeout o un mensaje en el chat, una entrada en el historial.
 */
export type Efecto =
  | { t: 'chat'; a: Extract<AccionChat, { t: 'timeout' } | { t: 'decir' }> }
  /** Personajes repartidos sin imagen: la app las busca y las manda con la acción «imagenes». */
  | { t: 'imagenes'; ids: string[] }
  | { t: 'historial'; titulo: string; detalle?: string }

export type ModuloJuego<E = unknown, A = unknown> = {
  id: string
  nombre: string
  descripcion: string
  inicial: () => E
  /** Opcional: pone al día una partida guardada por una versión anterior. */
  recuperar?: (guardado: E) => E
  /** Devuelve el estado nuevo, o el mismo si la acción no vale. Nunca modifica `e`. */
  aplicar: (e: E, a: A, ctx: Contexto) => E
  /** Lo que ven el panel y la tablet. */
  control: (e: E, ctx: Contexto) => unknown
  /** Lo que ve OBS: nada secreto. */
  publica: (e: E, ctx: Contexto) => unknown
  /** Opcional: un mensaje del chat mientras el juego está activo. Devuelve el mismo estado si no le interesa. */
  chat?: (e: E, m: MensajeChat, ctx: Contexto) => E
  /** Opcional: juegos con móviles. Lo que ve cada jugador y qué pasa cuando toca algo en su móvil. */
  jugador?: {
    vista: (e: E, id: string, ctx: Contexto) => unknown
    /** `a` viene de un móvil: no es de fiar, hay que comprobarlo. */
    aplicar: (e: E, id: string, a: unknown, ctx: Contexto) => E
  }
  /** Opcional: efectos de pasar de `antes` a `despues`. */
  efectos?: (antes: E, despues: E, ctx: Contexto) => Efecto[]
  /** Opcional: si este cambio termina una partida, qué se apunta en el historial. */
  historial?: (antes: E, despues: E, ctx: Contexto) => { titulo: string; detalle?: string } | null
  /** Opcional: qué se conserva al reiniciar el juego (p. ej. la configuración). Por defecto, nada. */
  reiniciar?: (e: E) => E
  /** Opcional: cuándo cambia sola la vista (fin de una cuenta atrás), para avisar a las pantallas a tiempo. */
  proximoCambio?: (e: E, ctx: Contexto) => number | null
}

export const definirJuego = <E, A>(m: ModuloJuego<E, A>) => m as unknown as ModuloJuego
