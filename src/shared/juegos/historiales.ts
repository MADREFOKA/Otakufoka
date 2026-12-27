/** Qué apunta cada juego en el historial al terminar una partida (sin tocar los módulos). */
import type { ModuloJuego } from '../juego'
import { opinionChat, type EstadoImpostor } from './impostor'
import type { EstadoAdivina } from './adivina'

type Hist<E> = (antes: E, despues: E) => { titulo: string; detalle?: string } | null

const impostor: Hist<EstadoImpostor> = (a, d) =>
  d.ganan && !a.ganan
    ? { titulo: `Ganan los ${d.ganan}`, detalle: `Impostor: ${d.impostores.map((i) => d.jugadores[i]?.nombre).join(' y ')} · ${d.secreto?.nombre ?? ''}${({ true: ' · el chat acertó', false: ' · el chat falló' } as Record<string, string>)[String(opinionChat(d)?.acierto)] ?? ''}` }
    : null

const adivina: Hist<EstadoAdivina> = (a, d) => {
  if (d.fase !== 'fin' || a.fase === 'fin') return null
  const orden = d.jugadores.filter((j) => j.acertado !== null).sort((x, y) => x.acertado! - y.acertado!)
  return { titulo: orden[0] ? `Primero: ${orden[0].nombre}` : 'Sin aciertos', detalle: orden.map((j) => `${j.acertado}º ${j.nombre}`).join(' · ') }
}

const HIST: Record<string, Hist<never>> = { impostor, adivina } as Record<string, Hist<never>>

export const conHistorial = (m: ModuloJuego): ModuloJuego => (HIST[m.id] && !m.historial ? { ...m, historial: HIST[m.id] as unknown as ModuloJuego['historial'] } : m)
