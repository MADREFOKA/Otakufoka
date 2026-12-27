import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { etiquetas, textoPista } from '../src/shared/campos'
import { validarDatos, type Datos, type Personaje } from '../src/shared/datos'
import { adivina } from '../src/shared/juegos/adivina'
import { parecido, pistaImpostor } from '../src/shared/juegos/impostor'
import { Almacen, ARCHIVO_MIOS } from '../src/main/nucleo/datos'
import { elegirCandidato, Imagenes, type Candidato } from '../src/main/nucleo/imagenes'
import { Motor } from '../src/main/nucleo/motor'
import { RedSala } from '../src/main/nucleo/redSala'

const RUTA = resolve(__dirname, '../datos/datos.json')
const DATOS = validarDatos(JSON.parse(readFileSync(RUTA, 'utf8'))) as Datos
const de = (nombre: string) => DATOS.personajes.find((p) => p.nombre === nombre)!
const carpeta = () => mkdtempSync(join(tmpdir(), 'otk-'))

describe('pistas y parecidos', () => {
  it('la pista es cierta para el personaje, la comparten otros y no dice ni su nombre ni su anime', () => {
    for (const p of DATOS.personajes) {
      const pista = pistaImpostor(p, DATOS.personajes, DATOS.animes, Math.random)
      expect(pista.length, p.id).toBeGreaterThan(5)
      expect(pista).not.toMatch(/undefined|Sin pista|Sale en/)
      const suyas = etiquetas(p).map((e) => textoPista(e)?.toLowerCase())
      expect(suyas.some((t) => t && pista.toLowerCase().startsWith(t)), `${p.id}: ${pista}`).toBe(true)
    }
  })
  it('el parecido respeta de qué anime tiene que ser y comparte algo raro', () => {
    const k = de('Killua Zoldyck')
    for (let i = 0; i < 20; i++) {
      expect(parecido(k, DATOS.personajes, 'mismo', Math.random).anime).toBe(k.anime)
      const otro = parecido(k, DATOS.personajes, 'otro', Math.random)
      expect(otro.anime).not.toBe(k.anime)
      expect(etiquetas(otro).filter((e) => etiquetas(k).includes(e)).length).toBeGreaterThan(2)
    }
  })
  it('con un solo anime sigue habiendo parecido aunque se pida de otro', () => {
    const uno = DATOS.personajes.filter((p) => p.anime === 'naruto')
    expect(parecido(uno[0], uno, 'otro', Math.random).id).not.toBe(uno[0].id)
  })
})

describe('datos del usuario', () => {
  const nuevo = (dir: string) => {
    const a = new Almacen(dir, dir, RUTA)
    a.cargarLocal()
    return a
  }
  const propio = (x: Partial<Personaje> = {}) => ({ id: 'mio-1', nombre: 'Foka', anime: 'naruto', pelo: ['azul', 'inventado'], poderes: ['agua'], ...x })

  it('añade, cambia, quita y recupera, y se guarda en disco', () => {
    const dir = carpeta()
    const a = nuevo(dir)
    const total = a.datos.personajes.length
    expect(a.cambiar({ t: 'guardarPersonaje', personaje: propio() })).toBe(true)
    expect(a.datos.personajes.find((p) => p.id === 'mio-1')).toMatchObject({ nombre: 'Foka', pelo: ['azul'], dificultad: 3 })
    a.cambiar({ t: 'guardarPersonaje', personaje: { ...de('Gaara'), nombre: 'Gaara de la Arena' } })
    a.cambiar({ t: 'quitarDato', id: 'naruto/pain' })
    const b = nuevo(dir)
    expect(b.datos.personajes).toHaveLength(total)
    expect(b.datos.personajes.find((p) => p.id === 'naruto/gaara')?.nombre).toBe('Gaara de la Arena')
    expect(b.paraPanel().quitados).toEqual([{ id: 'naruto/pain', nombre: 'Pain' }])
    b.cambiar({ t: 'restaurarDato', id: 'naruto/pain' })
    b.cambiar({ t: 'restaurarDato', id: 'naruto/gaara' })
    b.cambiar({ t: 'quitarDato', id: 'mio-1' })
    expect(b.datos.personajes).toEqual(DATOS.personajes)
  })
  it('un anime propio, con sus personajes; al quitarlo se van con él', () => {
    const a = nuevo(carpeta())
    expect(a.cambiar({ t: 'guardarPersonaje', personaje: propio({ anime: 'mio-foca' }) })).toBe(false)
    a.cambiar({ t: 'guardarAnime', anime: { id: 'mio-foca', nombre: 'Foca Z', alias: [] } })
    expect(a.cambiar({ t: 'guardarPersonaje', personaje: propio({ anime: 'mio-foca' }) })).toBe(true)
    a.cambiar({ t: 'quitarDato', id: 'mio-foca' })
    expect(a.mios).toEqual({ animes: [], personajes: [], quitados: [] })
  })
  it('no acepta imágenes que no sean https o de Medios', () => {
    const a = nuevo(carpeta())
    a.cambiar({ t: 'guardarPersonaje', personaje: propio({ imagen: 'javascript:alert(1)' }) })
    expect(a.mios.personajes[0].imagen).toBeNull()
    a.cambiar({ t: 'guardarPersonaje', personaje: propio({ imagen: '/medios/../config.json' }) })
    expect(a.mios.personajes[0].imagen).toBeNull()
  })
  it('si el archivo está estropeado, se aparta y no se pierde', () => {
    const dir = carpeta()
    writeFileSync(join(dir, ARCHIVO_MIOS), '{ roto')
    nuevo(dir).cambiar({ t: 'guardarPersonaje', personaje: propio() })
    expect(existsSync(join(dir, ARCHIVO_MIOS))).toBe(true)
    expect(readdirSync(dir).some((n) => n.includes('estropeado'))).toBe(true)
  })
})

describe('imágenes', () => {
  const c = (full: string, titulo: string, url: string): Candidato => ({ name: { full, alternative: [] }, image: { large: url }, media: { nodes: [{ title: { romaji: titulo, english: null } }] } })
  const kimetsu = DATOS.animes.find((a) => a.id === 'kimetsu-no-yaiba')!

  it('solo vale si es de su anime y se parece el nombre', () => {
    const t = de('Tanjiro Kamado')
    expect(elegirCandidato(t, kimetsu, [c('Tanjiro Otro', 'Otra serie', 'https://x/1.jpg')])).toBeNull()
    expect(elegirCandidato(t, kimetsu, [c('Nezuko Kamado', 'Kimetsu no Yaiba', 'https://x/2.jpg'), c('Tanjirou Kamado', 'Kimetsu no Yaiba: Yuukaku-hen', 'https://x/3.jpg')])).toBe('https://x/3.jpg')
  })
  it('pide en grupos, prueba con el alias, guarda lo encontrado y no repite', async () => {
    let peticiones = 0
    const f = (async (_u: unknown, init: RequestInit) => {
      peticiones++
      const { variables } = JSON.parse(String(init.body)) as { variables: Record<string, string> }
      const data = Object.fromEntries(Object.entries(variables).map(([k, n]) => [k.replace('q', 'c'), { characters: n === 'Goku' ? [c('Gokuu Son', 'Dragon Ball', 'https://x/goku.jpg')] : [] }]))
      return new Response(JSON.stringify({ data }))
    }) as typeof fetch
    const dir = carpeta()
    const goku = [{ p: de('Son Goku'), a: DATOS.animes.find((a) => a.id === 'dragon-ball')! }]
    expect(await new Imagenes(dir, f, 0).buscar(goku)).toEqual({ 'dragon-ball/son-goku': 'https://x/goku.jpg' })
    expect(peticiones).toBe(2)
    expect(await new Imagenes(dir, f, 0).buscar(goku)).toEqual({ 'dragon-ball/son-goku': 'https://x/goku.jpg' })
    expect(peticiones).toBe(2)
  })
  it('al repartir se piden y, al llegar, salen en la partida', () => {
    let ids: string[] = []
    const m = new Motor({ modulos: [adivina], datos: () => DATOS, efectos: (_j, l) => l.forEach((x) => x.t === 'imagenes' && (ids = x.ids)) })
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    for (const n of [1, 2, 3]) m.entrarJugador(`jugador-000${n}`, `J${n}`)
    m.aplicar(null, { t: 'elegirJuego', id: 'adivina' })
    m.aplicar('adivina', { t: 'empezar' })
    expect(ids).toHaveLength(3)
    m.aplicar('adivina', { t: 'imagenes', mapa: Object.fromEntries(ids.map((i) => [i, 'https://x/a.jpg'])) })
    expect(JSON.stringify(m.vistaJugador('jugador-0001')!.privada).match(/https:/g)).toHaveLength(2)
  })
  it('a un móvil por internet le llega la imagen del PC antes que la vista, y una sola vez', () => {
    const mio = { ...de('Gaara'), imagen: '/medios/foto.webp' }
    const m = new Motor({ modulos: [adivina], datos: () => ({ ...DATOS, personajes: [mio, { ...mio, id: 'mio-2' }] }) })
    m.aplicar(null, { t: 'salaAbrir', abierta: true })
    m.aplicar(null, { t: 'elegirJuego', id: 'adivina' })
    const red = new RedSala(m, () => 'data:image/webp;base64,AA', () => null, () => {})
    const llega: string[] = []
    red.hola('jugador-0001', 'A', { via: 'peer', enviar: (x) => llega.push(x.t), cerrar: () => {} })
    red.hola('jugador-0002', 'B', { via: 'lan', enviar: () => {}, cerrar: () => {} })
    m.aplicar('adivina', { t: 'empezar' })
    red.difundir()
    m.aplicar('adivina', { t: 'siguienteTurno' })
    red.difundir()
    expect(llega.filter((x) => x === 'imagen')).toHaveLength(1)
    expect(llega.lastIndexOf('imagen')).toBeLessThan(llega.lastIndexOf('vista'))
  })
})
