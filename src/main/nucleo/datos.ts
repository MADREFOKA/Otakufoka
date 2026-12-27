/**
 * Lista de animes y personajes: se descarga de `urlDatos` (la publica GitHub Actions), se guarda en caché y, si no
 * hay internet ni caché, se usa la copia que va dentro del instalador. Encima van los del usuario, que están en
 * «Mis personajes.json», en su carpeta de Documentos.
 */
import { existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import {
  cambiarMisDatos, datosVacios, limpiarMisDatos, mezclar, misDatosVacios, ponerAlDia, validarDatos,
  type AccionMisDatos, type Datos, type DatosPanel, type InfoDatos, type MisDatos,
} from '../../shared/datos'
import { escribirJson, leerJson } from './config'

export const ARCHIVO_MIOS = 'Mis personajes.json'

export class Almacen {
  /** La lista de la app con la del usuario encima: lo que usan los juegos. */
  datos: Datos = datosVacios()
  mios: MisDatos = misDatosVacios()
  private base: Datos = datosVacios()
  private origen: InfoDatos['origen'] = 'ninguno'
  private error: string | undefined
  private revision = 0
  private cache: string
  private rutaMios: string

  constructor(dir: string, dirUsuario: string, private incluidos: string | null) {
    this.cache = join(dir, 'datos.json')
    this.rutaMios = join(dirUsuario, ARCHIVO_MIOS)
  }

  private montar() {
    this.mios = ponerAlDia(this.mios, this.base)
    this.datos = mezclar(this.base, this.mios)
    this.revision++
  }

  /** Para que el panel vuelva a pedir la lista (p. ej. al encontrar una imagen). */
  tocar() {
    this.revision++
  }

  get info(): InfoDatos {
    return {
      origen: this.origen, generado: this.base.generado, personajes: this.datos.personajes.length, animes: this.datos.animes.length,
      mios: this.mios.personajes.length + Object.keys(this.mios.cambios).length, revision: this.revision, ...(this.error ? { error: this.error } : {}),
    }
  }

  /** Carga lo que hay en disco (lo del usuario, y la caché o la copia incluida). No usa la red. */
  cargarLocal() {
    const leido = leerJson(this.rutaMios)
    // Si el archivo está estropeado se aparta, para no escribir encima y perderlo.
    if (!leido && existsSync(this.rutaMios)) renameSync(this.rutaMios, this.rutaMios.replace(/\.json$/, ` (estropeado ${Date.now()}).json`))
    this.mios = limpiarMisDatos(leido)
    const c = validarDatos(leerJson(this.cache))
    const i = this.incluidos ? validarDatos(leerJson(this.incluidos)) : null
    // Tras actualizar la app, la lista del instalador puede ser más nueva que la guardada.
    if (c && (!i || c.generado >= i.generado)) [this.base, this.origen] = [c, 'cache']
    else if (i) [this.base, this.origen] = [i, 'incluidos']
    this.montar()
  }

  /** Descarga la versión de internet. Si falla, se queda con lo que tenía y apunta el error. */
  async actualizar(url: string, f: typeof fetch = fetch): Promise<boolean> {
    try {
      const r = await f(url, { signal: AbortSignal.timeout(20_000), headers: { 'Cache-Control': 'no-cache' } })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = validarDatos(await r.json())
      if (!d?.personajes.length) throw new Error('el archivo no tiene el formato esperado')
      this.error = undefined
      // Una app recién instalada puede llevar una lista más nueva que la publicada.
      if (d.generado < this.base.generado) return true
      escribirJson(this.cache, d)
      this.base = d
      this.origen = 'internet'
      this.montar()
      return true
    } catch (e) {
      this.error = `No se pudieron descargar los datos (${(e as Error).message}).`
      console.warn('[datos]', this.error)
      return false
    }
  }

  private guardarMios(m: MisDatos) {
    this.mios = m
    escribirJson(this.rutaMios, m)
    this.montar()
  }

  cambiar(a: AccionMisDatos): boolean {
    const m = cambiarMisDatos(this.mios, a, this.base)
    if (m === this.mios) return false
    this.guardarMios(m)
    return true
  }

  /** Lo del usuario, de una copia de seguridad (sustituye a lo que hubiera). */
  restaurarMios(x: unknown) {
    this.guardarMios(limpiarMisDatos(x))
  }

  /** Para el buscador del panel. */
  paraPanel(): DatosPanel {
    const nombre = (id: string) => this.base.personajes.find((x) => x.id === id)?.nombre ?? this.base.animes.find((x) => x.id === id)?.nombre
    return {
      ...this.datos,
      mios: [...[...this.mios.animes, ...this.mios.personajes].map((x) => x.id), ...Object.keys(this.mios.cambios)],
      revisados: this.mios.revisados,
      misDatos: this.mios,
      quitados: this.mios.quitados.flatMap((id) => (nombre(id) ? [{ id, nombre: nombre(id)! }] : [])),
    }
  }
}
