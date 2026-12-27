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

function partida(config: object = {}, ids = [ANA, BEA, CAI]) {
  const m = new Motor({ modulos: [torres], datos: () => DATOS })
  m.aplicar(null, { t: 'salaAbrir', abierta: true })
  ids.forEach((id, i) => m.entrarJugador(id, ['Ana', 'Bea', 'Cai'][i]))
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

  it('un jugador piensa una de la lista: la app contesta, van por turnos y al acertar gana un punto', () => {
    const m = partida({ piensa: ANA })
    expect(priv(m, ANA).pienso).toBe(true)
    expect(m.aplicarJugador(BEA, { t: 'tematica', tematica: { tipo: 'lista', etiquetas: ['pelo:azul'] } })).toBe(false)
    m.aplicarJugador(ANA, { t: 'tematica', tematica: { tipo: 'lista', etiquetas: ['pelo:rubio', 'poderes:rayo'] } })
    expect(priv(m, BEA)).toMatchObject({ meToca: true, partes: 2, tematica: null })
    // Buscar y decir
    m.aplicarJugador(BEA, { t: 'buscar', q: 'zenit' })
    expect(priv(m, BEA).encontrados[0].nombre).toBe('Zenitsu Agatsuma')
    expect(m.aplicarJugador(CAI, { t: 'decir', id: 'naruto/gaara' })).toBe(false)
    m.aplicarJugador(BEA, { t: 'decir', id: 'kimetsu-no-yaiba/zenitsu-agatsuma' })
    m.aplicarJugador(CAI, { t: 'decir', id: 'hunter-x-hunter/killua-zoldyck' })
    expect(pub(m).dichos.map((d) => d.respuesta)).toEqual(['si', 'no'])
    // No se repite personaje
    expect(m.aplicarJugador(BEA, { t: 'decir', id: 'hunter-x-hunter/killua-zoldyck' })).toBe(false)
    // Media temática: falla, se le dice y pasa el turno
    m.aplicarJugador(BEA, { t: 'adivinar', etiquetas: ['pelo:rubio', 'armas:espada'] })
    expect(priv(m, CAI).intentos[0]).toMatchObject({ bien: false, partes: 1 })
    m.aplicarJugador(CAI, { t: 'adivinar', etiquetas: ['poderes:rayo', 'pelo:rubio'] })
    expect(pub(m)).toMatchObject({ fase: 'fin', ganador: 'Cai', puntos: [{ nombre: 'Cai', puntos: 1 }] })
    expect(pub(m).tematica).toContain('pelo rubio')
    // Otra: piensa el siguiente
    m.aplicar('torres', { t: 'otra' })
    expect(est(m)).toMatchObject({ fase: 'pensando', piensa: BEA })
  })

  it('libre: contesta y juzga quien la pensó, y valen personajes que no están en la lista', () => {
    const m = partida({ piensa: ANA })
    m.aplicarJugador(ANA, { t: 'tematica', tematica: { tipo: 'libre', texto: ' Los que llegan <tarde> ' } })
    m.aplicarJugador(BEA, { t: 'decir', nombre: 'Mi primo' })
    expect(priv(m, BEA).esperando).toBe(true)
    expect(m.aplicarJugador(CAI, { t: 'responder', n: 1, si: true })).toBe(false)
    m.aplicarJugador(ANA, { t: 'responder', n: 1, si: true })
    expect(priv(m, CAI)).toMatchObject({ meToca: true, esperando: false })
    m.aplicarJugador(CAI, { t: 'adivinar', texto: 'impuntuales' })
    m.aplicarJugador(ANA, { t: 'juzgar', n: 1, si: true })
    expect(pub(m)).toMatchObject({ fase: 'fin', ganador: 'Cai', tematica: 'Los que llegan tarde' })
  })

  it('la temática no sale en OBS, ni en los móviles, ni en el panel si el presentador juega', () => {
    const m = partida()
    const t = est(m).tematica as { etiquetas: string[] }
    m.aplicar('torres', { t: 'presentadorJuega', si: true })
    m.aplicar('torres', { t: 'verTematica', ver: false })
    m.aplicarJugador(ANA, { t: 'decir', id: 'naruto/gaara' })
    for (const x of [pub(m), priv(m, ANA), ctl(m)]) expect(JSON.stringify(x)).not.toContain(t.etiquetas[0])
    expect(ctl(m)).toMatchObject({ oculta: true, texto: null })
    m.aplicar('torres', { t: 'rendirse' })
    expect(ctl(m).texto).toBeTruthy()
  })

  it('sin móviles: el presentador la piensa, apunta, corrige y la da por acertada', () => {
    const m = partida({ piensa: 'presentador' }, [])
    m.aplicar('torres', { t: 'tematica', tematica: { tipo: 'lista', etiquetas: ['anime:naruto'] } })
    m.aplicar('torres', { t: 'decir', id: 'naruto/gaara' })
    m.aplicar('torres', { t: 'decir', id: 'bleach/ichigo-kurosaki' })
    expect(ctl(m).dichos.map((d) => d.respuesta)).toEqual(['si', 'no'])
    m.aplicar('torres', { t: 'responder', n: 2, respuesta: 'si' })
    expect(ctl(m).dichos[1].respuesta).toBe('si')
    m.aplicar('torres', { t: 'acertado', quien: null })
    expect(pub(m)).toMatchObject({ fase: 'fin', ganador: null, tematica: 'Sale en Naruto' })
  })
})
