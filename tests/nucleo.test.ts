import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import type { Datos } from '../src/shared/datos'
import type { MensajeServidor, VistaControl, VistaPublica } from '../src/shared/protocolo'
import { arrancar } from '../src/main/nucleo/app'
import { validarDatos } from '../src/main/nucleo/datos'
import { Ajustes } from '../src/main/nucleo/config'
import { PREFIJO_PEER } from '../src/shared/sala'

const DATOS = JSON.parse(readFileSync(resolve(__dirname, '../datos/datos.json'), 'utf8')) as Datos

describe('datos incluidos', () => {
  it('ids únicos, cada personaje en un anime que existe y sin imágenes dentro', () => {
    const animes = new Set(DATOS.animes.map((a) => a.id))
    expect(new Set(DATOS.personajes.map((p) => p.id)).size).toBe(DATOS.personajes.length)
    for (const p of DATOS.personajes) {
      expect(animes.has(p.anime), p.id).toBe(true)
      expect(['protagonista', 'aliado', 'rival', 'mentor', 'villano', 'secundario']).toContain(p.papel)
      expect(p.dificultad).toBeGreaterThanOrEqual(1)
      expect(p.dificultad).toBeLessThanOrEqual(5)
      if (p.imagen) expect(p.imagen).toMatch(/^https:/)
    }
  })
})

describe('junto a OP-Fokagames', () => {
  it('no comparte puerto, sala de PeerJS ni página de los móviles', () => {
    const c = new Ajustes(mkdtempSync(join(tmpdir(), 'otk-'))).valor
    expect(c.puerto).toBe(4810)
    expect(PREFIJO_PEER).toBe('otakufoka-')
    expect(c.urlJugar).toBe('https://madrefoka.github.io/Otakufoka/directo/jugar.html')
  })
})

describe('validarDatos', () => {
  it('rechaza lo que no es un datos.json', () => {
    expect(validarDatos(null)).toBeNull()
    expect(validarDatos({ hola: 1 })).toBeNull()
  })
  it('acepta uno sin animes', () => {
    const d = validarDatos({ personajes: [], generado: 'x' })!
    expect(d.animes).toEqual([])
  })
})

describe('servidor', () => {
  let app: Awaited<ReturnType<typeof arrancar>>
  let url: string
  beforeAll(async () => {
    const dir = mkdtempSync(join(tmpdir(), 'otk-'))
    app = await arrancar({ dir, dirWeb: resolve(__dirname, '../dist/web'), datosIncluidos: resolve(__dirname, '../datos/datos.json'), version: 'test', red: false })
    url = `ws://127.0.0.1:${app.puerto}/ws`
  })
  afterAll(() => app.cerrar())

  const abrir = (hola: object) =>
    new Promise<{ ws: WebSocket; primero: MensajeServidor; siguiente: () => Promise<MensajeServidor> }>((ok, mal) => {
      const ws = new WebSocket(url)
      const cola: MensajeServidor[] = []
      const esperando: ((m: MensajeServidor) => void)[] = []
      ws.on('message', (d) => {
        const m = JSON.parse(String(d))
        const f = esperando.shift()
        if (f) f(m)
        else cola.push(m)
      })
      const siguiente = () => new Promise<MensajeServidor>((r) => (cola.length ? r(cola.shift()!) : esperando.push(r)))
      ws.on('open', async () => {
        ws.send(JSON.stringify({ t: 'hola', ...hola }))
        ok({ ws, primero: await siguiente(), siguiente })
      })
      ws.on('error', mal)
    })

  it('el panel local entra sin PIN y ve el sistema', async () => {
    const { ws, primero } = await abrir({ rol: 'control' })
    expect(primero.t).toBe('vista')
    const v = (primero as { v: VistaControl }).v
    expect(v.sistema.datos.personajes).toBe(DATOS.personajes.length)
    expect(v.sistema.qrPanel).toContain('<svg')
    ws.close()
  })

  it('una acción del panel llega al overlay', async () => {
    const panel = await abrir({ rol: 'control' })
    const obs = await abrir({ rol: 'publica' })
    panel.ws.send(JSON.stringify({ t: 'accion', juego: null, a: { t: 'elegirJuego', id: 'adivina' } }))
    let m: MensajeServidor
    do m = await obs.siguiente()
    while ((m as { v: VistaPublica }).v.juego !== 'adivina')
    panel.ws.close()
    obs.ws.close()
  })

  it('la copia de seguridad se descarga y se recupera', async () => {
    const base = `http://127.0.0.1:${app.puerto}`
    app.motor.aplicar(null, { t: 'perfil', perfil: { nombre: 'Foka' } })
    const zip = await (await fetch(`${base}/api/copia`)).arrayBuffer()
    app.motor.aplicar(null, { t: 'perfil', perfil: { nombre: 'Otro' } })
    expect((await fetch(`${base}/api/copia`, { method: 'POST', body: zip })).ok).toBe(true)
    expect(app.motor.estado.perfil.nombre).toBe('Foka')
  })

  it('el overlay no puede mandar acciones', async () => {
    const obs = await abrir({ rol: 'publica' })
    const antes = app.motor.estado
    obs.ws.send(JSON.stringify({ t: 'accion', juego: null, a: { t: 'elegirJuego', id: null } }))
    await new Promise((r) => setTimeout(r, 100))
    expect(app.motor.estado).toBe(antes)
    obs.ws.close()
  })

  it('sirve las pantallas y no deja salir de la carpeta web', async () => {
    const base = `http://127.0.0.1:${app.puerto}`
    expect((await fetch(`${base}/overlay`)).status).toBe(200)
    expect((await fetch(`${base}/panel`)).headers.get('content-type')).toContain('text/html')
    expect((await fetch(`${base}/..%2F..%2Fpackage.json`)).status).toBe(404)
    const d = await (await fetch(`${base}/datos.json`)).json()
    expect(d.personajes).toHaveLength(DATOS.personajes.length)
  })
})

describe('PIN de la tablet', () => {
  it('sin PIN o con PIN malo no entra; con el bueno sí; bloquea tras 5 fallos', async () => {
    const { Servidor } = await import('../src/main/nucleo/servidor')
    const s = new Servidor({
      dirWeb: resolve(__dirname, '../dist/web'), puerto: 0, pin: () => '123456', datosJson: () => '{}',
      alMensaje: () => {}, alCambiarClientes: () => {},
      vistaPara: () => ({ t: 'error', texto: 'vista' }), esLocal: () => false,
    })
    const puerto = await s.escuchar(48900)
    const probar = (hola: object) =>
      new Promise<string>((ok) => {
        const ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`)
        ws.on('open', () => ws.send(JSON.stringify({ t: 'hola', ...hola })))
        ws.on('message', (d) => { ok(JSON.parse(String(d)).t); ws.close() })
      })
    expect(await probar({ rol: 'control' })).toBe('rechazado')
    expect(await probar({ rol: 'control', pin: '000000' })).toBe('rechazado')
    expect(await probar({ rol: 'control', pin: '123456' })).toBe('error') // = entró y recibió su vista
    expect(await probar({ rol: 'publica' })).toBe('error') // el overlay no necesita PIN
    for (let i = 0; i < 5; i++) await probar({ rol: 'control', pin: '999999' })
    expect(await probar({ rol: 'control', pin: '123456' })).toBe('rechazado') // bloqueado un minuto
    s.cerrar()
  })
})
