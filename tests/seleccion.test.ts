import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validarDatos, type Datos } from '../src/shared/datos'
import { adivina, type EstadoAdivina, type VistaAdivinaControl, type VistaAdivinaJugador } from '../src/shared/juegos/adivina'
import { impostor, type EstadoImpostor, type VistaImpostorControl } from '../src/shared/juegos/impostor'
import { describir, elegibles, limpiarSeleccion } from '../src/shared/juegos/seleccion'
import type { VistaControl } from '../src/shared/protocolo'
import { Motor } from '../src/main/nucleo/motor'

const DATOS = validarDatos(JSON.parse(readFileSync(resolve(__dirname, '../datos/datos.json'), 'utf8'))) as Datos
const sel = (x: object) => limpiarSeleccion({ dificultad: 5, ...x })

function partida(juego: 'impostor' | 'adivina', n: number, guardado?: object) {
  const m = new Motor({ modulos: [impostor, adivina], datos: () => DATOS, guardado })
  m.aplicar(null, { t: 'salaAbrir', abierta: true })
  for (let i = 0; i < n; i++) m.entrarJugador(`jugador-${1000 + i}`, `J${i}`)
  m.aplicar(null, { t: 'elegirJuego', id: juego })
  return m
}
const ctl = <T>(m: Motor, j: string) => m.vistaControl({} as VistaControl['sistema']).control[j] as T

describe('selección de personajes', () => {
  it('mismo campo, cualquiera; campos distintos, todos; y por animes y fama', () => {
    const rubios = elegibles(DATOS, sel({ tema: ['pelo:rubio'] }))
    expect(rubios.every((p) => p.pelo.includes('rubio'))).toBe(true)
    const mas = elegibles(DATOS, sel({ tema: ['pelo:rubio', 'pelo:blanco'] }))
    expect(mas.length).toBeGreaterThan(rubios.length)
    const rayo = elegibles(DATOS, sel({ tema: ['pelo:rubio', 'pelo:blanco', 'poderes:rayo'] }))
    expect(rayo.map((p) => p.nombre)).toEqual(expect.arrayContaining(['Killua Zoldyck', 'Zenitsu Agatsuma']))
    expect(rayo.every((p) => p.poderes.includes('rayo'))).toBe(true)
    const n = elegibles(DATOS, sel({ animes: ['naruto', 'bleach'], dificultad: 1 }))
    expect(new Set(n.map((p) => p.anime))).toEqual(new Set(['naruto', 'bleach']))
    expect(n.every((p) => p.dificultad === 1)).toBe(true)
  })
  it('ignora lo que no existe y se explica en una línea', () => {
    expect(limpiarSeleccion({ tema: ['pelo:arcoiris', 'nada'], animes: [3], dificultad: 9 })).toEqual({ animes: [], tema: [], dificultad: 3 })
    expect(describir(DATOS, sel({ animes: ['naruto', 'bleach'], tema: ['pelo:rubio'] }))).toBe('Naruto y Bleach · pelo: rubio')
    expect(describir(DATOS, sel({}))).toBe('')
  })
})

describe('los juegos respetan la selección', () => {
  it('El impostor: carta y parecido salen de lo elegido, sin repetir', () => {
    const m = partida('impostor', 4)
    m.aplicar('impostor', { t: 'seleccion', seleccion: { animes: ['naruto'], tema: ['pelo:negro'], dificultad: 5 } })
    m.aplicar('impostor', { t: 'config', config: { tipo: 'parecido', parecidoDe: 'otro' } })
    const posibles = elegibles(DATOS, sel({ animes: ['naruto'], tema: ['pelo:negro'] })).map((p) => p.id)
    const salidos: string[] = []
    for (let i = 0; i < posibles.length; i++) {
      m.aplicar('impostor', { t: 'empezar' })
      const e = m.estado.juegos.impostor as EstadoImpostor
      for (const c of e.cartas) expect(posibles).toContain(c.personaje!.id)
      salidos.push(e.secreto!.id)
      m.aplicar('impostor', { t: 'lobby' })
    }
    expect(new Set(salidos).size).toBe(posibles.length)
  })
  it('si no hay bastantes, no empieza y el panel lo dice', () => {
    const m = partida('adivina', 6)
    m.aplicar('adivina', { t: 'seleccion', seleccion: { tema: ['armas:latigo'], dificultad: 5 } })
    m.aplicar('adivina', { t: 'empezar' })
    const c = ctl<VistaAdivinaControl>(m, 'adivina')
    expect(c.fase).toBe('lobby')
    expect(c.disponibles).toBeLessThan(6)
    m.aplicar('adivina', { t: 'seleccion', seleccion: { tema: ['oficios:deportista'] } })
    m.aplicar('adivina', { t: 'empezar' })
    expect(ctl<VistaAdivinaControl>(m, 'adivina').fase).toBe('jugando')
    expect((m.vistaJugador('jugador-1000')!.privada as VistaAdivinaJugador).tema).toBe('oficio: deportista')
  })
  it('una partida guardada con la 0.2.1 se recupera', () => {
    const viejo = { juegos: { impostor: { ...(impostor.inicial() as object), seleccion: undefined, recientes: undefined, config: { impostores: 2, tipo: 'parecido', dificultad: 2 } }, adivina: { fase: 'lobby', dificultad: 5, jugadores: [], aciertos: 0, turno: null, verPersonajes: false, presentadorJuega: true } } }
    const m = partida('impostor', 3, JSON.parse(JSON.stringify(viejo)))
    expect(ctl<VistaImpostorControl>(m, 'impostor')).toMatchObject({ config: { impostores: 2, tipo: 'parecido', parecidoDe: 'igual' }, seleccion: { dificultad: 2, animes: [] } })
    expect(m.estado.juegos.adivina as EstadoAdivina).toMatchObject({ seleccion: { dificultad: 5 }, presentadorJuega: true, recientes: [] })
    m.aplicar('impostor', { t: 'empezar' })
    expect(ctl<VistaImpostorControl>(m, 'impostor').fase).toBe('ronda')
  })
})
