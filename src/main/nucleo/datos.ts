/**
 * Lista de animes y personajes: se descarga de `urlDatos` (la publica GitHub Actions), se guarda en caché y, si no hay
 * internet ni caché, se usa la copia que va dentro del instalador.
 */
import { join } from 'node:path'
import { datosVacios, type Datos, type InfoDatos } from '../../shared/datos'
import { escribirJson, leerJson } from './config'

const LISTAS = ['animes', 'personajes'] as const

/** Acepta un datos.json aunque le falten listas; rechaza lo que no lo parece. */
export function validarDatos(x: unknown): Datos | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  if (!Array.isArray(o.personajes)) return null
  const d = datosVacios()
  for (const k of LISTAS) if (Array.isArray(o[k])) (d[k] as unknown[]) = o[k] as unknown[]
  d.generado = typeof o.generado === 'string' ? o.generado : ''
  return d
}

export class Almacen {
  datos: Datos = datosVacios()
  info: InfoDatos = { origen: 'ninguno', generado: '', personajes: 0, animes: 0 }
  private cache: string

  constructor(dir: string, private incluidos: string | null) {
    this.cache = join(dir, 'datos.json')
  }

  private usar(d: Datos, origen: InfoDatos['origen'], error?: string) {
    this.datos = d
    this.info = {
      origen, generado: d.generado, personajes: d.personajes.length, animes: d.animes.length, ...(error ? { error } : {}),
    }
  }

  /** Carga lo que hay en disco (caché o copia incluida). No usa la red. */
  cargarLocal() {
    const c = validarDatos(leerJson(this.cache))
    if (c) return this.usar(c, 'cache')
    const i = this.incluidos ? validarDatos(leerJson(this.incluidos)) : null
    if (i) return this.usar(i, 'incluidos')
  }

  /** Descarga la versión de internet. Si falla, se queda con lo que tenía y apunta el error. */
  async actualizar(url: string, f: typeof fetch = fetch): Promise<boolean> {
    try {
      const r = await f(url, { signal: AbortSignal.timeout(20_000), headers: { 'Cache-Control': 'no-cache' } })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = validarDatos(await r.json())
      if (!d) throw new Error('el archivo no tiene el formato esperado')
      escribirJson(this.cache, d)
      this.usar(d, 'internet')
      return true
    } catch (e) {
      const error = `No se pudieron descargar los datos (${(e as Error).message}).`
      this.info = { ...this.info, error }
      console.warn('[datos]', error)
      return false
    }
  }
}
