/**
 * Imágenes de los personajes. No van en la lista: cuando un personaje sale en una partida (o se abre en el panel)
 * se le pregunta a la API de AniList y se guarda el enlace en este PC. Solo se pide lo que se usa, en grupos
 * pequeños y despacio: sus condiciones no permiten recopilar datos en masa.
 */
import { join } from 'node:path'
import type { Anime, Personaje } from '../../shared/datos'
import { normalizar } from '../../shared/texto'
import { escribirJson, leerJson } from './config'

const API = 'https://graphql.anilist.co'
const DIA = 86_400_000
const POR_PETICION = 15
/** Su límite puede bajar a 30 peticiones por minuto: unas pocas seguidas y luego, una cada 2 segundos. */
const PAUSA = 2100
const SEGUIDAS = 6
const ENTRE_SEGUIDAS = 350

type Guardada = { url: string | null; cuando: number }
type Titulo = { romaji: string | null; english: string | null }
export type Candidato = {
  name: { full: string | null; alternative: (string | null)[] | null }
  image: { large: string | null } | null
  media: { nodes: { title: Titulo }[] } | null
}

/** Para comparar romanizaciones: «Tanjirou» = «Tanjiro», «Gokuu» = «Goku». */
const palabras = (s: string) => normalizar(s).replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').split(' ').filter((x) => x.length > 1 || s.length === 1)

const mismoAnime = (t: Titulo, a: Anime) => {
  const titulos = [t.romaji, t.english].filter((x): x is string => !!x).map(normalizar)
  return [a.nombre, ...a.alias].map(normalizar).some((n) => n && titulos.some((x) => x === n || x.startsWith(`${n} `)))
}

/** El que es de ese anime y más se parece en el nombre. Si ninguno es de ese anime, mejor sin imagen que otra. */
export function elegirCandidato(p: Personaje, a: Anime, l: Candidato[]): string | null {
  const mias = new Set([p.nombre, ...p.alias].flatMap(palabras))
  let mejor: { url: string; n: number } | null = null
  for (const c of l) {
    const url = c.image?.large
    if (!url || !/^https:\/\//.test(url) || /default\.(jpg|png)$/.test(url) || !c.media?.nodes.some((m) => mismoAnime(m.title, a))) continue
    const n = [...new Set(palabras([c.name.full, ...(c.name.alternative ?? [])].filter(Boolean).join(' ')))].filter((x) => mias.has(x)).length
    if (n && (!mejor || n > mejor.n)) mejor = { url, n }
  }
  return mejor?.url ?? null
}

/** Qué se va probando: el nombre, sus otros nombres y, si no, cada palabra suelta. */
export const busquedas = (p: Personaje) => [...new Set([p.nombre, ...p.alias, ...p.nombre.split(' ').filter((x) => x.length > 2)])].slice(0, 5)

export class Imagenes {
  private ruta: string
  private guardadas: Record<string, Guardada>
  private cola: Promise<unknown> = Promise.resolve()
  private libre = 0
  /** Cuándo salieron las últimas peticiones. */
  private salidas: number[] = []

  constructor(dir: string, private f: typeof fetch = fetch, private pausa = PAUSA) {
    this.ruta = join(dir, 'imagenes.json')
    const l = leerJson<Record<string, Guardada>>(this.ruta)
    this.guardadas = l && typeof l === 'object' ? l : {}
  }

  /** La que ya se conoce (null = no la tiene; undefined = aún no se ha buscado, o hace mucho). */
  conocida(id: string): string | null | undefined {
    const g = this.guardadas[id]
    return g && Date.now() - g.cuando < (g.url ? 60 : 7) * DIA ? g.url : undefined
  }

  /** Enlaces ya guardados, para el panel. */
  enlaces(): Record<string, string> {
    return Object.fromEntries(Object.entries(this.guardadas).flatMap(([id, g]) => (g.url ? [[id, g.url]] : [])))
  }

  /** Busca las que falten y devuelve las encontradas. Las peticiones van de una en una. */
  buscar(l: { p: Personaje; a: Anime }[]): Promise<Record<string, string>> {
    const r = this.cola.then(() => this.buscarYa(l))
    this.cola = r.catch(() => {})
    return r
  }

  private async buscarYa(l: { p: Personaje; a: Anime }[]) {
    const r: Record<string, string> = {}
    const nuevas = l.filter(({ p }) => {
      const c = this.conocida(p.id)
      if (c) r[p.id] = c
      return c === undefined
    })
    // Primero todos por su nombre; con los que no salgan, todos sus otros nombres a la vez.
    const probar = async (intentos: { p: Personaje; a: Anime; texto: string }[]) => {
      for (let i = 0; i < intentos.length; i += POR_PETICION) {
        const grupo = intentos.slice(i, i + POR_PETICION)
        const listas = await this.pedir(grupo.map((x) => x.texto))
        grupo.forEach(({ p, a }, k) => {
          const url = r[p.id] ? null : elegirCandidato(p, a, listas[k])
          if (!url) return
          r[p.id] = url
          this.guardadas[p.id] = { url, cuando: Date.now() }
        })
      }
    }
    await probar(nuevas.map((x) => ({ ...x, texto: x.p.nombre })))
    await probar(nuevas.filter(({ p }) => !r[p.id]).flatMap((x) => busquedas(x.p).slice(1).map((texto) => ({ ...x, texto }))))
    const faltan = nuevas.filter(({ p }) => !r[p.id])
    for (const { p } of faltan) this.guardadas[p.id] = { url: null, cuando: Date.now() }
    escribirJson(this.ruta, this.guardadas)
    return r
  }

  private async pedir(nombres: string[], otraVez = true): Promise<Candidato[][]> {
    const ahora = Date.now()
    this.salidas = this.salidas.filter((t) => ahora - t < SEGUIDAS * this.pausa)
    const toca = this.salidas.length < SEGUIDAS ? (this.salidas.at(-1) ?? 0) + Math.min(ENTRE_SEGUIDAS, this.pausa) : this.salidas[0] + SEGUIDAS * this.pausa
    await new Promise((s) => setTimeout(s, Math.max(0, toca - ahora, this.libre - ahora)))
    this.salidas.push(Date.now())
    const query = `query(${nombres.map((_, i) => `$q${i}:String`).join(',')}){${nombres
      .map((_, i) => `c${i}:Page(perPage:8){characters(search:$q${i},sort:[SEARCH_MATCH,FAVOURITES_DESC]){name{full alternative}image{large}media(perPage:6,sort:POPULARITY_DESC){nodes{title{romaji english}}}}}`)
      .join(' ')}}`
    const res = await this.f(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: Object.fromEntries(nombres.map((n, i) => [`q${i}`, n])) }),
      signal: AbortSignal.timeout(15_000),
    })
    if (res.status === 429 && otraVez) {
      this.libre = Date.now() + Math.min(90, Number(res.headers.get('retry-after')) || 60) * 1000
      return this.pedir(nombres, false)
    }
    if (!res.ok) throw new Error(`AniList: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`)
    const { data } = (await res.json()) as { data: Record<string, { characters: Candidato[] } | null> }
    return nombres.map((_, i) => data?.[`c${i}`]?.characters ?? [])
  }
}
