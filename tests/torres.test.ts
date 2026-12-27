import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validarDatos, type Datos } from '../src/shared/datos'
import { contestar, MIN_CUMPLEN, pensar, torres, type EstadoTorres, type VistaTorresControl, type VistaTorresJugador, type VistaTorresPublica } from '../src/shared/juegos/torres'
import type { VistaControl } from '../src/shared/protocolo'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = validarDatos(JSON.parse(readFileSync(resolve(__dirname, '../datos/datos.json'), 'utf8'))) as Datos
const ANA = 'jugador-0001'
const BEA = 'jugador-0002'
const CAI = 'jugador-0003'
const DANI = 'jugador-0004'
const lista = (...etiquetas: string[]) => ({ tipo: 'lista' as const, etiquetas })

/** Ana (y Cai) contra Bea (y Dani). Empieza el primer equipo. */
function partida(config: object = {}, ids = [ANA, BEA]) {
  const m = new Motor({ modulos: [torres], datos: () => DATOS, azar: () => 0.1 })
  m.aplicar(null, { t: 'salaAbrir', abierta: true })
  ids.forEach((id, i) => m.entrarJugador(id, ['Ana', 'Bea', 'Cai', 'Dani'][i]))
  m.aplicar(null, { t: 'elegirJuego', id: 'torres' })
  m.aplicar('torres', { t: 'config', ...config })
  m.aplicar('torres', { t: 'empezar' })
  return m
}
const priv = (m: Motor, id: string) => m.vistaJugador(id)!.privada as VistaTorresJugador
const pub = (m: Motor) => m.vistaPublica().publica as VistaTorresPublica
const ctl = (m: Motor) => m.vistaControl({} as VistaControl['sistema']).control.torres as VistaTorresControl
const est = (m: Motor) => m.estado.juegos.torres as EstadoTorres

describe('Las torres', () => {
  it('la app piensa temáticas que cumplen bastantes, también dobles', () => {
    for (const doble of [false, true])
      for (let i = 0; i < 25; i++) {
        const t = pensar(DATOS.personajes, doble, [], Math.random)!
        expect(t).toHaveLength(doble ? 2 : 1)
        expect(DATOS.personajes.filter((p) => contestar(p, t) === 'si').length).toBeGreaterThanOrEqual(MIN_CUMPLEN)
      }
  })

  it('si falta el dato, no dice que no', () => {
    const p = { ...DATOS.personajes[0], pelo: [], armas: ['arco'] }
    expect(contestar(p, ['pelo:rubio'])).toBe('duda')
    expect(contestar(p, ['pelo:rubio', 'armas:espada'])).toBe('no')
  })

  it('uno contra uno: cada uno piensa la del otro, dicen personajes por turnos y acertar da un punto', () => {
    const m = partida({ meta: 2 })
    expect(pub(m).torres.map((t) => t.equipo)).toEqual(['Ana', 'Bea'])
    expect(priv(m, ANA).tocaPensar && priv(m, BEA).tocaPensar).toBe(true)
    // Ana piensa la de Bea, y Bea la de Ana.
    m.aplicarJugador(ANA, { t: 'tematica', tematica: lista('armas:espada') })
    expect(pub(m).fase).toBe('pensando')
    m.aplicarJugador(BEA, { t: 'tematica', tematica: lista('pelo:rubio', 'poderes:rayo') })
    expect(pub(m)).toMatchObject({ fase: 'jugando', turno: 0 })
    // Cada uno ve solo la que ha pensado.
    expect(priv(m, ANA).torres.map((t) => t.tematica)).toEqual([null, 'Usa una espada'])
    expect(priv(m, BEA).torres[1].tematica).toBeNull()

    m.aplicarJugador(ANA, { t: 'buscar', q: 'zenit' })
    expect(priv(m, ANA).encontrados[0].nombre).toBe('Zenitsu Agatsuma')
    expect(m.aplicarJugador(BEA, { t: 'decir', id: 'one-piece/roronoa-zoro' })).toBe(false)
    m.aplicarJugador(ANA, { t: 'decir', id: 'kimetsu-no-yaiba/zenitsu-agatsuma' })
    m.aplicarJugador(BEA, { t: 'decir', id: 'kimetsu-no-yaiba/zenitsu-agatsuma' })
    m.aplicarJugador(ANA, { t: 'decir', id: 'hunter-x-hunter/killua-zoldyck' })
    expect(pub(m).torres.map((t) => t.dichos.map((d) => d.respuesta))).toEqual([['si', 'no'], ['si']])
    // Bea falla: pierde el turno. Ana acierta media, y luego las dos.
    m.aplicarJugador(BEA, { t: 'adivinar', etiquetas: ['pelo:rubio'] })
    m.aplicarJugador(ANA, { t: 'adivinar', etiquetas: ['pelo:rubio', 'armas:espada'] })
    expect(priv(m, ANA).torres[0].intento).toMatchObject({ bien: false, partes: 1 })
    m.aplicar('torres', { t: 'pasar' })
    m.aplicarJugador(ANA, { t: 'adivinar', etiquetas: ['poderes:rayo', 'pelo:rubio'] })
    expect(pub(m)).toMatchObject({ fase: 'fin', ganador: 0, campeon: null })
    expect(pub(m).torres.map((t) => t.puntos)).toEqual([1, 0])

    // Siguiente ronda: empieza el otro y se conservan los puntos. Al llegar a la meta hay campeón.
    m.aplicar('torres', { t: 'otra' })
    expect(est(m)).toMatchObject({ fase: 'pensando', turno: 1, puntos: [1, 0] })
    m.aplicar('torres', { t: 'tematica', torre: 0, tematica: lista('anime:naruto') })
    m.aplicar('torres', { t: 'tematica', torre: 1, tematica: lista('anime:bleach') })
    m.aplicar('torres', { t: 'acertado', equipo: 0 })
    expect(pub(m).campeon).toBe(0)
    m.aplicar('torres', { t: 'otra' })
    expect(est(m)).toMatchObject({ puntos: [0, 0], campeon: null })
  })

  it('por equipos: se reparten solos o a mano, juega cualquiera del equipo y contesta el rival', () => {
    const m = partida({}, [ANA, BEA, CAI, DANI])
    expect(ctl(m).equipos.map((l) => l.map((j) => j.nombre))).toEqual([['Ana', 'Cai'], ['Bea', 'Dani']])
    expect(pub(m).torres[0].equipo).toBe('Equipo 1')
    m.aplicarJugador(CAI, { t: 'tematica', tematica: lista('anime:naruto') })
    m.aplicarJugador(DANI, { t: 'tematica', tematica: { tipo: 'libre', texto: ' Los que llegan <tarde> ' } })
    m.aplicarJugador(CAI, { t: 'decir', nombre: 'Mi primo' })
    expect(priv(m, ANA).torres[0].esperando).toBe(true)
    expect(m.aplicarJugador(ANA, { t: 'responder', n: 1, si: true })).toBe(false)
    m.aplicarJugador(BEA, { t: 'responder', n: 1, si: true })
    expect(pub(m)).toMatchObject({ turno: 1 })
    expect(pub(m).torres[0].dichos[0].respuesta).toBe('si')
    m.aplicarJugador(DANI, { t: 'decir', id: 'naruto/gaara' })
    m.aplicarJugador(ANA, { t: 'adivinar', texto: 'impuntuales' })
    m.aplicarJugador(DANI, { t: 'juzgar', n: 1, si: true })
    expect(pub(m)).toMatchObject({ fase: 'fin', ganador: 0 })
    expect(pub(m).torres[0].tematica).toBe('Los que llegan tarde')
    m.aplicar('torres', { t: 'equipo', id: CAI, equipo: 1 })
    m.aplicar('torres', { t: 'nombre', equipo: 1, nombre: 'Focas' })
    m.aplicar('torres', { t: 'otra' })
    expect(pub(m).torres.map((t) => t.equipo)).toEqual(['Ana', 'Focas'])
  })

  it('las pone la app: distintas, y no salen en OBS, móviles ni panel si el presentador juega', () => {
    const m = partida({ piensa: 'app' })
    const [a, b] = est(m).torres.map((t) => (t.tematica as { etiquetas: string[] }).etiquetas[0])
    expect(a).not.toBe(b)
    m.aplicar('torres', { t: 'presentadorJuega', si: true })
    m.aplicarJugador(ANA, { t: 'decir', id: 'naruto/gaara' })
    for (const x of [pub(m), priv(m, ANA), priv(m, BEA), ctl(m)]) for (const y of [a, b]) expect(JSON.stringify(x)).not.toContain(y)
    expect(ctl(m).torres.map((t) => t.tematica)).toEqual([null, null])
    m.aplicar('torres', { t: 'rendirse' })
    expect(pub(m).ganador).toBeNull()
    expect(ctl(m).torres.every((t) => t.tematica)).toBe(true)
  })

  it('sin móviles: el presentador escribe las dos, apunta, corrige y da el punto', () => {
    const m = partida({ meta: 1 }, [])
    m.aplicar('torres', { t: 'tematica', torre: 0, tematica: lista('anime:naruto') })
    m.aplicar('torres', { t: 'tematica', torre: 1, tematica: lista('pelo:rubio') })
    m.aplicar('torres', { t: 'decir', id: 'naruto/gaara' })
    m.aplicar('torres', { t: 'decir', id: 'naruto/gaara' })
    expect(ctl(m).torres.map((t) => t.dichos[0].respuesta)).toEqual(['si', 'no'])
    m.aplicar('torres', { t: 'responder', torre: 1, n: 1, respuesta: 'si' })
    expect(ctl(m)).toMatchObject({ turno: 0 })
    expect(ctl(m).torres[1].dichos[0].respuesta).toBe('si')
    const antes = est(m)
    m.aplicar('torres', { t: 'acertado', equipo: 1 })
    const h = torres.historial!(antes, est(m), { datos: DATOS } as never)
    expect(h).toEqual({ titulo: 'Gana Equipo 2', detalle: 'Equipo 1 0 – 1 Equipo 2 · última: Tiene el pelo rubio' })
  })
})
