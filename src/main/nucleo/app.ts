/** Arranca el núcleo: configuración, datos, motor y servidor. Lo usan Electron y el modo sin ventana. */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { basename, join } from 'node:path'
import QRCode from 'qrcode'
import type { AccionChat } from '../../shared/chat'
import type { InfoActualizacion, MensajeCliente, MensajeServidor, Rol, Sistema } from '../../shared/protocolo'
import { MODULOS } from '../../shared/juegos'
import { CentroChat } from '../chat/centro'
import { cofreSinCifrar, type Cofre } from '../chat/cofre'
import { Ajustes, escribirJson, leerJson, leerPeer, nuevoPin } from './config'
import { Historial } from './historial'
import { AJUSTES_COPIA, crearCopia, escribirArchivos, leerCopia } from './copia'
import { atajo, limpiarTecla } from '../../shared/atajos'
import { limpiarAtajos } from './config'
import { Almacen } from './datos'
import { Imagenes } from './imagenes'
import { Motor, type EstadoApp } from './motor'
import { RedSala } from './redSala'
import { Servidor } from './servidor'

export type OpcionesApp = {
  /** Carpeta de datos del usuario (config, caché, partida). */
  dir: string
  /** Carpeta con las pantallas compiladas (dist/web). */
  dirWeb: string
  /** datos.json que va dentro del instalador. */
  datosIncluidos: string | null
  version: string
  /** false para no descargar datos ni conectar el chat al arrancar (pruebas). */
  red?: boolean
  /** Dónde guardar los tokens (en Electron, cifrados). */
  cofre?: Cofre
  /** fetch para webs con Cloudflare (Kick). En Electron, el de Chromium. */
  fetchWeb?: typeof fetch
  /** Carpeta visible del presentador (Documentos/Otakufoka) con Medios. Por defecto, dentro de `dir`. */
  dirUsuario?: string
  /** Abrir una carpeta en el explorador (solo Electron). */
  abrirCarpeta?: (ruta: string) => void
  /** Teclas globales (Electron): registra las del mapa y devuelve las que no se han podido usar. */
  teclas?: (mapa: Record<string, string>, alPulsar: (id: string) => void) => string[]
  /** Actualizaciones de la app (electron-updater). */
  actualizador?: Actualizador
  /** Para pruebas: opciones de los conectores. */
  chat?: Partial<import('../chat/centro').OpcionesCentro>
}

/** Lo que hace el proceso de Electron para actualizar la app. */
export type Actualizador = {
  buscar: () => void
  instalar: () => void
  info: () => Omit<InfoActualizacion, 'auto'>
  /** Se llama cuando cambia el estado (para refrescar el panel). */
  alCambiar: (fn: () => void) => void
}

/** IPs de la red local, primero las de casa (192.168.x.x). */
export function ipsLocales(): string[] {
  const ips: string[] = []
  for (const lista of Object.values(networkInterfaces()))
    for (const i of lista ?? []) if (i.family === 'IPv4' && !i.internal) ips.push(i.address)
  const peso = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2)
  return ips.sort((a, b) => peso(a) - peso(b))
}

/** Nombre seguro para un medio subido (sin rutas) y solo imágenes. */
export function nombreMedio(n: string) {
  const base = basename(n.replace(/\\/g, '/')).normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 80)
  return /\.(png|jpe?g|gif|webp|avif)$/i.test(base) && !base.startsWith('.') ? base : null
}

/** Una imagen de Medios como data URL, para los móviles que juegan por internet (no llegan a este PC). */
export function leerMedio(dir: string, src: string): string | null {
  try {
    const n = nombreMedio(decodeURIComponent(src.replace(/^\/medios\//, '')))
    const tipo = n && ({ png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', avif: 'avif' } as Record<string, string>)[n.split('.').pop()!.toLowerCase()]
    if (!n || !tipo || statSync(join(dir, n)).size > 600_000) return null
    return `data:image/${tipo};base64,${readFileSync(join(dir, n)).toString('base64')}`
  } catch {
    return null
  }
}

export async function arrancar(o: OpcionesApp) {
  const ajustes = new Ajustes(o.dir)
  const historial = new Historial(o.dir)
  const dirUsuario = o.dirUsuario ?? o.dir
  const almacen = new Almacen(o.dir, dirUsuario, o.datosIncluidos)
  almacen.cargarLocal()
  const imagenes = new Imagenes(o.dir, o.fetchWeb)
  const dirMedios = join(dirUsuario, 'Medios')
  mkdirSync(dirMedios, { recursive: true })

  const rutaPartida = join(o.dir, 'partida.json')
  let servidor: Servidor | undefined
  let qr = { url: '', svg: '' }
  let qrJugar = { url: '', svg: '' }

  const actualizarDatos = async () => {
    if (o.red === false) return
    await almacen.actualizar(ajustes.valor.urlDatos)
    motor.refrescar()
  }

  const avisos: Sistema['avisos'] = []
  let nAviso = 0
  const avisar = (texto: string) => {
    avisos.push({ id: ++nAviso, texto, cuando: Date.now() })
    if (avisos.length > 5) avisos.shift()
    motor.refrescar()
  }

  /** Imágenes de unos personajes: las guardadas y, si hay red, las que falten. Si falla, se juega sin ellas. */
  const buscarImagenes = async (ids: string[], aFondo = true): Promise<Record<string, string>> => {
    const l = ids.flatMap((id) => {
      const p = almacen.datos.personajes.find((x) => x.id === id)
      const a = almacen.datos.animes.find((x) => x.id === p?.anime)
      return p && a && !p.imagen ? [{ p, a }] : []
    })
    if (o.red === false) return Object.fromEntries(l.flatMap(({ p }) => (imagenes.conocida(p.id) ? [[p.id, imagenes.conocida(p.id)!]] : [])))
    try {
      return await imagenes.buscar(l, almacen.datos.personajes, aFondo)
    } catch (e) {
      console.warn('[imagenes]', (e as Error).message)
      return {}
    }
  }

  /**
   * Imágenes para el buscador del panel: solo las que se están viendo, lo último primero. Van en grupos pequeños
   * para que una partida que empiece a la vez no tenga que esperar a que terminen todas.
   */
  let porVer: string[] = []
  let viendo = false
  const verImagenes = async (ids: string[]) => {
    porVer = [...new Set([...ids, ...porVer])].filter((id) => imagenes.conocida(id) === undefined).slice(0, 60)
    if (viendo) return
    viendo = true
    // Los que no están entre los más conocidos de su anime cuestan más: se dejan para el final.
    let dificiles: string[] = []
    while (porVer.length || dificiles.length) {
      if (!imagenes.hayHueco()) {
        await new Promise((r) => setTimeout(r, 1000))
        continue
      }
      // Al preguntar por un anime llegan también las de sus otros personajes.
      const pendiente = (id: string) => imagenes.conocida(id) === undefined
      porVer = porVer.filter(pendiente)
      const aFondo = !porVer.length
      const grupo = aFondo ? dificiles.splice(0, 4) : porVer.splice(0, 6)
      const r = await buscarImagenes(grupo, aFondo)
      if (!aFondo) dificiles = [...new Set([...dificiles, ...grupo.filter(pendiente)])].slice(-60)
      if (!Object.keys(r).length) continue
      almacen.tocar()
      motor.refrescar()
    }
    viendo = false
  }

  const motor = new Motor({
    modulos: MODULOS,
    datos: () => almacen.datos,
    guardado: leerJson<EstadoApp>(rutaPartida),
    efectos: (_juego, efectos) => {
      for (const ef of efectos) {
        if (ef.t === 'imagenes') void buscarImagenes(ef.ids).then((mapa) => Object.keys(mapa).length && motor.aplicar(_juego, { t: 'imagenes', mapa }))
        else if (ef.t === 'historial')
          historial.anotar({ juego: _juego, nombreJuego: MODULOS.find((m) => m.id === _juego)?.nombre ?? _juego, titulo: ef.titulo, ...(ef.detalle ? { detalle: ef.detalle } : {}), cuando: Date.now() })
        else if (ef.t === 'chat') void chat.accion(ef.a).catch((e) => avisar(`Error del chat: ${(e as Error).message}`))
      }
    },
    sistema: (a) => {
      if (a.t === 'actualizarDatos') void actualizarDatos()
      else if (a.t === 'guardarAnime' || a.t === 'guardarPersonaje' || a.t === 'quitarDato' || a.t === 'restaurarDato') {
        if (!almacen.cambiar(a)) avisar('No se ha podido guardar: revisa el nombre y el anime.')
        motor.refrescar()
      } else if (a.t === 'buscarImagenes') {
        if (Array.isArray(a.ids)) void verImagenes(a.ids.slice(0, 60).map(String))
      } else if (a.t === 'abrirCarpeta') o.abrirCarpeta?.(dirUsuario)
      else if (a.t === 'atajoTecla') {
        const t = a.tecla === null ? null : limpiarTecla(a.tecla)
        if (atajo(String(a.id)) && (t || a.tecla === null)) {
          // Una tecla solo puede tener un atajo: se quita de los demás.
          const mapa = Object.fromEntries(Object.entries(ajustes.valor.atajos).filter(([id, k]) => id !== a.id && k !== t))
          if (t) mapa[String(a.id)] = t
          ajustes.cambiar({ atajos: limpiarAtajos(mapa) })
          registrarTeclas()
        }
        motor.refrescar()
      } else if (a.t === 'atajoProbar') {
        const r = ejecutarAtajo(String(a.id))
        if (!r.ok && r.error) avisar(r.error)
      } else if (a.t === 'historialBorrar') {
        historial.borrar(typeof a.id === 'number' ? a.id : undefined)
        motor.refrescar()
      } else if (a.t === 'appBuscar') o.actualizador?.buscar()
      else if (a.t === 'appInstalar') o.actualizador?.instalar()
      else if (a.t === 'appAuto') {
        ajustes.cambiar({ actualizarSola: !!a.auto })
        motor.refrescar()
      }
      else if (a.t === 'salaEchar') red.echar(String(a.id))
      else if (a.t === 'salaNueva') void prepararQr().then(() => motor.refrescar())
      else if (a.t === 'twitchConectar' && !ajustes.valor.twitchClientId) avisar('Falta el Client ID de Twitch de Otakufoka.')
      else if (a.t !== 'nuevoPin') void chat.accion(a as AccionChat).catch((e) => avisar(`Error del chat: ${(e as Error).message}`))
      if (a.t === 'nuevoPin') {
        ajustes.cambiar({ pin: nuevoPin() })
        void prepararQr().then(() => {
          servidor?.echarRemotos()
          motor.refrescar()
        })
      }
    },
  })

  const chat = new CentroChat({
    ajustes,
    cofre: o.cofre ?? cofreSinCifrar(o.dir),
    alMensaje: (m) => motor.chat(m) || motor.refrescar(),
    alCambiar: () => motor.refrescar(),
    alAviso: avisar,
    fetchWeb: o.fetchWeb,
    ...o.chat,
  })

  const red = new RedSala(motor, (src) => leerMedio(dirMedios, src), () => leerPeer(ajustes.valor.peer), () => motor.refrescar())

  /** Enlace para los móviles: la página pública con el código (y el servidor PeerJS si es propio). */
  const urlJugar = () => {
    const u = new URL(ajustes.valor.urlJugar)
    u.searchParams.set('sala', motor.estado.sala.codigo)
    if (ajustes.valor.peer) u.searchParams.set('p', ajustes.valor.peer)
    return u.toString()
  }

  const urlsPanel = () => ipsLocales().map((ip) => `http://${ip}:${servidor!.puerto}/panel`)

  async function prepararQr() {
    const url = `${urlsPanel()[0] ?? `http://127.0.0.1:${servidor!.puerto}/panel`}?pin=${ajustes.valor.pin}`
    qr = { url, svg: await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) }
    const uj = urlJugar()
    if (uj !== qrJugar.url) qrJugar = { url: uj, svg: await QRCode.toString(uj, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) }
  }

  const sistema = (): Sistema => ({
    version: o.version,
    urlsPanel: urlsPanel(),
    urlOverlay: `http://127.0.0.1:${servidor!.puerto}/overlay`,
    pin: ajustes.valor.pin,
    qrPanel: qr.svg,
    jugar: {
      url: qrJugar.url,
      urlLan: ipsLocales()[0] ? `http://${ipsLocales()[0]}:${servidor!.puerto}/jugar` : null,
      qr: qrJugar.svg,
      puente: red.puente.estado,
      ...(red.puente.error ? { error: red.puente.error } : {}),
    },
    pantallas: servidor!.cuenta(),
    datos: almacen.info,
    chat: chat.info(),
    twitchListo: !!ajustes.valor.twitchClientId,
    abrirCarpetas: !!o.abrirCarpeta,
    carpeta: dirUsuario,
    actualizacion: { ...(o.actualizador?.info() ?? { estado: 'no-disponible' }), auto: ajustes.valor.actualizarSola },
    historial: historial.entradas.slice(-100),
    atajos: { teclas: ajustes.valor.atajos, fallidas: teclasFallidas, globales: !!o.teclas },
    avisos,
  })

  const vistaPara = (rol: Rol): MensajeServidor => ({
    t: 'vista',
    v: rol === 'control' ? motor.vistaControl(sistema()) : motor.vistaPublica(),
  })

  /** Un atajo solo hace algo si su juego está abierto. */
  function ejecutarAtajo(id: string): { ok: boolean; error?: string } {
    const x = atajo(id)
    if (!x) return { ok: false, error: 'Ese atajo no existe.' }
    if (x.juego && motor.estado.juego !== x.juego) return { ok: false, error: `«${x.nombre}» es de otro juego: abre ${MODULOS.find((m) => m.id === x.juego)?.nombre ?? x.juego}.` }
    motor.aplicar(x.juego, x.accion)
    return { ok: true }
  }

  let teclasFallidas: string[] = []
  function registrarTeclas() {
    if (!o.teclas) return
    teclasFallidas = o.teclas(ajustes.valor.atajos, (id) => void ejecutarAtajo(id))
  }

  const copia = {
    crear: () =>
      crearCopia({
        medios: dirMedios,
        personajes: almacen.mios,
        partida: { ...motor.estado, juego: null, prueba: null, sala: undefined },
        historial: historial.entradas,
        ajustes: Object.fromEntries(AJUSTES_COPIA.map((k) => [k, ajustes.valor[k]])),
        version: o.version,
      }),
    restaurar: (zip: Buffer) => {
      const c = leerCopia(new Uint8Array(zip), nombreMedio)
      escribirArchivos(dirMedios, c.medios)
      if (c.partida && typeof c.partida === 'object') motor.restaurar(c.partida as Partial<EstadoApp>)
      if (c.personajes) almacen.restaurarMios(c.personajes)
      if (Array.isArray(c.historial)) historial.reemplazar(c.historial)
      ajustes.restaurar(c.ajustes)
      registrarTeclas()
      motor.refrescar()
      return { ok: true, medios: c.medios.length }
    },
  }

  servidor = new Servidor({
    atajo: ejecutarAtajo,
    copia,
    dirWeb: o.dirWeb,
    puerto: ajustes.valor.puerto,
    pin: () => ajustes.valor.pin,
    datosJson: () => JSON.stringify({ ...almacen.paraPanel(), imagenes: imagenes.enlaces() }),
    vistaPara,
    alMensaje: (_c, m: Extract<MensajeCliente, { t: 'accion' }>) => {
      motor.aplicar(typeof m.juego === 'string' ? m.juego : null, m.a)
    },
    alCambiarClientes: () => motor.refrescar(),
    dirMedios,
    subirMedio: (nombre, datos) => {
      const n = nombreMedio(nombre)
      if (!n) return { ok: false, error: 'Solo imágenes (png, jpg, gif, webp o avif).' }
      writeFileSync(join(dirMedios, n), datos)
      motor.refrescar()
      return { ok: true, nombre: n }
    },
    jugadorLan: {
      hola: (id, nombre, enviar, cerrar) => red.hola(id, nombre, { via: 'lan', enviar, cerrar }),
      mensaje: (id, m) => red.mensaje(id, m),
      fuera: (id, enviar) => red.fuera(id, 'lan', enviar),
    },
    puente: {
      conectado: (enviar) => red.puenteConectado(enviar),
      mensaje: (m) => red.puenteMensaje(m),
      fuera: () => red.puenteFuera(),
    },
  })

  // Guardar la partida (con calma) y avisar a todas las pantallas en cada cambio. Con mucho chat, como mucho
  // unas 8 veces por segundo.
  let guardar: NodeJS.Timeout | undefined
  let pendiente = false
  let ultima = 0
  motor.alCambiar(() => {
    if (!pendiente) {
      pendiente = true
      const ms = Math.max(0, ultima + 120 - Date.now())
      setTimeout(() => {
        pendiente = false
        ultima = Date.now()
        servidor!.difundir()
        red.difundir()
      }, ms)
    }
    clearTimeout(guardar)
    guardar = setTimeout(() => escribirJson(rutaPartida, motor.estado), 800)
  })

  const puerto = await servidor.escuchar(ajustes.valor.puerto)
  await prepararQr()
  void actualizarDatos()
  o.actualizador?.alCambiar(() => motor.refrescar())
  registrarTeclas()
  if (o.actualizador && ajustes.valor.actualizarSola) setTimeout(() => o.actualizador!.buscar(), 8000)
  if (o.red !== false) void chat.iniciar()

  return {
    puerto,
    motor,
    almacen,
    ajustes,
    servidor,
    chat,
    red,
    sistema,
    cerrar() {
      clearTimeout(guardar)
      motor.parar()
      chat.cerrar()
      escribirJson(rutaPartida, motor.estado)
      servidor!.cerrar()
    },
  }
}
