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
  }, 30_000)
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
    expect(a.mios).toEqual({ animes: [], personajes: [], cambios: {}, quitados: [], revisados: [] })
  })
  it('de los de la lista solo guarda lo que cambia, y lo demás se sigue actualizando', () => {
    const dir = carpeta()
    const a = nuevo(dir)
    a.cambiar({ t: 'guardarPersonaje', personaje: { ...de('Gaara'), dificultad: 5 } })
    expect(a.mios.cambios).toEqual({ 'naruto/gaara': { dificultad: 5 } })
    a.cambiar({ t: 'revisado', id: 'naruto/gaara', si: true })
    // Lista nueva, con otro dato corregido.
    const otra = join(dir, 'otra.json')
    writeFileSync(otra, JSON.stringify({ ...DATOS, personajes: DATOS.personajes.map((p) => (p.nombre === 'Gaara' ? { ...p, pelo: ['azul'] } : p)) }))
    const b = new Almacen(dir, dir, otra)
    b.cargarLocal()
    expect(b.datos.personajes.find((p) => p.id === 'naruto/gaara')).toMatchObject({ dificultad: 5, pelo: ['azul'] })
    expect(b.paraPanel().revisados).toEqual(['naruto/gaara'])
    // Si la lista ya trae un cambio, deja de contar como suyo; el resto sigue.
    writeFileSync(otra, JSON.stringify({ ...DATOS, personajes: DATOS.personajes.map((p) => (p.nombre === 'Gaara' ? { ...p, dificultad: 5 } : p)) }))
    const al = new Almacen(dir, dir, otra)
    al.cargarLocal()
    expect(al.mios.cambios).toEqual({})
    expect(al.datos.personajes.find((p) => p.id === 'naruto/gaara')?.dificultad).toBe(5)
    // Volver a su valor de siempre quita el cambio.
    a.cambiar({ t: 'guardarPersonaje', personaje: de('Gaara') })
    expect(a.mios.cambios).toEqual({})
  })
  it('lo guardado con la 0.5.0 (personajes enteros) se pasa a cambios', () => {
    const dir = carpeta()
    writeFileSync(join(dir, ARCHIVO_MIOS), JSON.stringify({ animes: [], quitados: [], personajes: [{ ...de('Gaara'), nombre: 'Gaara 2' }, { ...propio(), dificultad: 2 }] }))
    const a = nuevo(dir)
    expect(a.mios.cambios).toEqual({ 'naruto/gaara': { nombre: 'Gaara 2' } })
    expect(a.mios.personajes.map((p) => p.id)).toEqual(['mio-1'])
    expect(a.datos.personajes.find((p) => p.id === 'naruto/gaara')?.nombre).toBe('Gaara 2')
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
  const c = (full: string, url: string): Candidato => ({ name: { full, alternative: [] }, image: { large: url } })
  const naruto = DATOS.personajes.filter((p) => p.anime === 'naruto')

  it('reconoce otras romanizaciones y no confunde a los de la misma familia', () => {
    const kimetsu = DATOS.personajes.filter((p) => p.anime === 'kimetsu-no-yaiba')
    expect(elegirCandidato(de('Tanjiro Kamado'), [c('Nezuko Kamado', 'https://x/2.jpg'), c('Tanjirou Kamado', 'https://x/3.jpg')], kimetsu)?.url).toBe('https://x/3.jpg')
    expect(elegirCandidato(de('Madara Uchiha'), [c('Sasuke Uchiha', 'https://x/s.jpg')], naruto)).toBeNull()
    // Una palabra suelta de un alias, o un apellido que en otro es el nombre, no bastan.
    const suelto = (n: string, a: string[]): Candidato => ({ name: { full: n, alternative: a }, image: { large: 'https://x/z.jpg' } })
    const op = DATOS.personajes.filter((p) => p.anime === 'one-piece')
    const el = (id: string) => DATOS.personajes.find((p) => p.id === id)!
    expect(elegirCandidato(el('one-piece/king'), [suelto('Brook', ['Soul King'])], op)).toBeNull()
    expect(elegirCandidato(el('one-piece/caesar-clown'), [suelto('Buggy', ['Buggy the Clown'])], op)).toBeNull()
    expect(elegirCandidato(el('naruto/kaguya-otsutsuki'), [suelto('Kimimaro Kaguya', [])], naruto)).toBeNull()
    expect(elegirCandidato(el('one-piece/monkey-d-garp'), [suelto('Garp', [])], op)).not.toBeNull()
    expect(elegirCandidato(el('dragon-ball/androide-17'), [suelto('Jinzouningen 17-gou', ['Android 17'])], DATOS.personajes)).not.toBeNull()
  })
  it('una consulta por anime sirve para todos los suyos; los que falten, por su nombre; y no repite', async () => {
    const consultas: string[] = []
    const f = (async (_u: unknown, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: Record<string, string> }
      const data = Object.fromEntries(
        Object.entries(variables).map(([k, n]) => {
          consultas.push(n)
          const media = [{ title: { romaji: 'NARUTO', english: null }, characters: { nodes: [c('Naruto Uzumaki', 'https://x/n.jpg'), c('Gaara', 'https://x/g.jpg')] } }]
          return [k.replace('q', 'c'), query.includes('type:ANIME') ? { media } : { characters: n === 'Pain' ? [{ ...c('Pain', 'https://x/p.jpg'), media: { nodes: media } }] : [] }]
        }),
      )
      return new Response(JSON.stringify({ data }))
    }) as typeof fetch
    const dir = carpeta()
    const a = DATOS.animes.find((x) => x.id === 'naruto')!
    const im = new Imagenes(dir, f)
    expect(await im.buscar([{ p: de('Naruto Uzumaki'), a }, { p: de('Pain'), a }], DATOS.personajes)).toEqual({ 'naruto/naruto-uzumaki': 'https://x/n.jpg', 'naruto/pain': 'https://x/p.jpg' })
    expect(consultas).toEqual(['Naruto', 'Pain'])
    // Gaara vino con la primera consulta, y al reabrir la app se recuerda.
    expect(await new Imagenes(dir, f).buscar([{ p: de('Gaara'), a }], DATOS.personajes)).toEqual({ 'naruto/gaara': 'https://x/g.jpg' })
    expect(consultas).toHaveLength(2)
  })
  it('deja consultas libres para las partidas aunque el panel pida muchas', async () => {
    const f = (async (_u: unknown, i: RequestInit) => new Response(JSON.stringify({ data: Object.fromEntries(Object.keys(JSON.parse(String(i.body)).variables).map((k) => [k.replace('q', 'c'), { media: [], characters: [] }])) }))) as typeof fetch
    const im = new Imagenes(carpeta(), f)
    expect(im.hayHueco()).toBe(true)
    await im.buscar(DATOS.animes.slice(0, 5).map((a) => ({ a, p: DATOS.personajes.find((p) => p.anime === a.id)! })), DATOS.personajes)
    await im.buscar(DATOS.animes.slice(5, 7).map((a) => ({ a, p: DATOS.personajes.find((p) => p.anime === a.id)! })), DATOS.personajes)
    expect(im.hayHueco()).toBe(false)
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
