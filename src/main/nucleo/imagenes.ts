/**
 * Imágenes de los personajes. No van en la lista: cuando un personaje sale en una partida (o se ve en el panel) se
 * le pregunta a la API de AniList y se guarda el enlace en este PC. Se pide solo lo que se usa: sus condiciones no
 * permiten recopilar datos en masa.
 *
 * AniList deja unas 30 consultas por minuto y cuenta cada una aunque vayan juntas en la misma petición. Por eso se
 * pregunta por anime (una consulta trae a sus personajes más conocidos) y solo de uno en uno por los que falten.
 */
import { join } from 'node:path'
import type { Anime, Personaje } from '../../shared/datos'
import { normalizar } from '../../shared/texto'
import { escribirJson, leerJson } from './config'

const API = 'https://graphql.anilist.co'
const DIA = 86_400_000
const MINUTO = 61_000
/** Consultas por minuto que gastamos como mucho (su límite es 30). */
const POR_MINUTO = 28
/** De esas, las que puede gastar el buscador del panel: el resto se guarda para las partidas. */
const PARA_EL_PANEL = 20
const POR_PETICION = 8

type Guardada = { url: string | null; cuando: number; /** nombre en AniList */ como?: string }
type Titulo = { romaji: string | null; english: string | null }
export type Candidato = { name: { full: string | null; alternative: (string | null)[] | null }; image: { large: string | null } | null }
type Obra = { title: Titulo; characters?: { nodes: Candidato[] } | null; mas?: { nodes: Candidato[] } | null }
type Pagina = { media?: Obra[]; characters?: (Candidato & { media: { nodes: Obra[] } | null })[] } | null

/** Para comparar romanizaciones: «Tanjirou» = «Tanjiro», «Gokuu» = «Goku». */
const palabras = (s: string) => normalizar(s).replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').split(' ').filter((x) => x.length > 1 || s.length === 1)
const nombresDe = (p: Personaje) => [p.nombre, ...p.alias]

const mismoAnime = (t: Titulo, a: Anime) => {
  const titulos = [t.romaji, t.english].filter((x): x is string => !!x).map(normalizar)
  return [a.nombre, ...a.alias].map(normalizar).some((n) => n && titulos.some((x) => x === n || x.startsWith(`${n} `)))
}

/**
 * De los personajes de su anime, el que más se parece en el nombre. Tiene que coincidir algo que no compartan otros
 * de la lista: con solo el apellido, Madara Uchiha saldría con la cara de Sasuke. Mejor sin imagen que con otra.
 */
export function elegirCandidato(p: Personaje, l: Candidato[], delAnime: Personaje[]): { url: string; como: string } | null {
  const mias = new Set(nombresDe(p).flatMap(palabras))
  const deOtros = new Set(delAnime.filter((q) => q.id !== p.id).flatMap((q) => nombresDe(q).flatMap(palabras)))
  let mejor: { url: string; como: string; n: number } | null = null
  for (const c of l) {
    const url = c.image?.large
    if (!url || !/^https:\/\//.test(url) || /default\.(jpg|png)$/.test(url)) continue
    const suyas = new Set(palabras([c.name.full, ...(c.name.alternative ?? [])].filter(Boolean).join(' ')))
    const comunes = [...mias].filter((x) => suyas.has(x))
    const completo = nombresDe(p).some((n) => palabras(n).length > 0 && palabras(n).every((x) => suyas.has(x)))
    if (!completo && !comunes.some((x) => !deOtros.has(x))) continue
    // Entre dos iguales, el que tiene su nombre principal, no un alias.
    const n = comunes.length + (completo ? 10 : 0) + palabras(c.name.full ?? '').filter((x) => mias.has(x)).length / 10
    if (!mejor || n > mejor.n) mejor = { url, como: c.name.full ?? '', n }
  }
  return mejor && { url: mejor.url, como: mejor.como }
}

const PERSONAJE = 'name{full alternative}image{large}'
/** AniList da 25 por página: dos páginas en la misma consulta, que los animes grandes tienen muchos personajes. */
const CONOCIDOS = (pagina: number) => `characters(page:${pagina},perPage:25,sort:[FAVOURITES_DESC]){nodes{${PERSONAJE}}}`
const POR_ANIME = (q: string) => `Page(perPage:3){media(search:${q},type:ANIME,sort:[POPULARITY_DESC]){title{romaji english}${CONOCIDOS(1)}mas:${CONOCIDOS(2)}}}`
const POR_NOMBRE = (q: string) => `Page(perPage:8){characters(search:${q},sort:[SEARCH_MATCH,FAVOURITES_DESC]){${PERSONAJE} media(perPage:6,sort:POPULARITY_DESC){nodes{title{romaji english}}}}}`

export class Imagenes {
  private ruta: string
  private guardadas: Record<string, Guardada>
  private cola: Promise<unknown> = Promise.resolve()
  /** Cuándo se hizo cada consulta del último minuto. */
  private gastadas: number[] = []
  private parado = 0

  constructor(dir: string, private f: typeof fetch = fetch) {
    this.ruta = join(dir, 'imagenes-2.json')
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

  /** Con qué nombre está cada uno en AniList (para revisar los aciertos). */
  nombres(): Record<string, string> {
    return Object.fromEntries(Object.entries(this.guardadas).flatMap(([id, g]) => (g.url ? [[id, g.como ?? '']] : [])))
  }

  private recientes() {
    const t = Date.now()
    this.gastadas = this.gastadas.filter((x) => t - x < MINUTO)
    return this.gastadas
  }

  /** Si el buscador del panel puede preguntar ya, sin dejar sin consultas a una partida. */
  hayHueco() {
    return Date.now() >= this.parado && this.recientes().length < PARA_EL_PANEL
  }

  /**
   * Busca las que falten de `l` y devuelve las encontradas. `todos`: la lista entera, para aprovechar la respuesta
   * de un anime con los demás personajes suyos. Sin `aFondo` solo se pregunta por anime.
   */
  buscar(l: { p: Personaje; a: Anime }[], todos: Personaje[], aFondo = true): Promise<Record<string, string>> {
    const r = this.cola.then(() => this.buscarYa(l, todos, aFondo))
    this.cola = r.catch(() => {})
    return r
  }

  private async buscarYa(l: { p: Personaje; a: Anime }[], todos: Personaje[], aFondo: boolean) {
    const faltan = () => l.filter(({ p }) => this.conocida(p.id) === undefined)
    const suyos = (a: Anime) => todos.filter((p) => p.anime === a.id)
    const probar = (p: Personaje, c: Candidato[], delAnime: Personaje[]) => {
      if (this.conocida(p.id)) return
      const x = elegirCandidato(p, c, delAnime)
      if (x) this.guardadas[p.id] = { ...x, cuando: Date.now() }
    }
    const animes = () => [...new Map(faltan().map(({ a }) => [a.id, a])).values()]

    // 1. Por anime: por su nombre y, si no lo encuentra así, por sus otros títulos.
    const vistos = new Set<string>()
    const porAnime = async (preguntas: { a: Anime; q: string }[]) => {
      const paginas = await this.pedir(preguntas.map((x) => x.q), POR_ANIME)
      preguntas.forEach(({ a }, i) => {
        const c = (paginas[i]?.media ?? []).filter((m) => mismoAnime(m.title, a)).flatMap((m) => [...(m.characters?.nodes ?? []), ...(m.mas?.nodes ?? [])])
        if (c.length) vistos.add(a.id)
        const delAnime = suyos(a)
        for (const p of delAnime) probar(p, c, delAnime)
      })
    }
    await porAnime(animes().map((a) => ({ a, q: a.nombre })))
    await porAnime(animes().filter((a) => !vistos.has(a.id)).flatMap((a) => a.alias.slice(0, 2).map((q) => ({ a, q }))))

    // 2. Los que no están entre los más conocidos de su anime, por su nombre y luego por los otros.
    for (const ronda of aFondo ? [0, 1] : []) {
      const preguntas = faltan().flatMap((x) => nombresDe(x.p).slice(ronda, ronda + 1).map((q) => ({ ...x, q })))
      const paginas = await this.pedir(preguntas.map((x) => x.q), POR_NOMBRE)
      preguntas.forEach(({ p, a }, i) => probar(p, (paginas[i]?.characters ?? []).filter((c) => c.media?.nodes.some((m) => mismoAnime(m.title, a))), suyos(a)))
    }
    if (aFondo) for (const { p } of faltan()) this.guardadas[p.id] = { url: null, cuando: Date.now() }
    escribirJson(this.ruta, this.guardadas)
    return Object.fromEntries(l.flatMap(({ p }) => (this.conocida(p.id) ? [[p.id, this.conocida(p.id)!]] : [])))
  }

  private async pedir(textos: string[], consulta: (q: string) => string): Promise<Pagina[]> {
    const r: Pagina[] = []
    while (r.length < textos.length) {
      const libres = POR_MINUTO - this.recientes().length
      const espera = Math.max(this.parado - Date.now(), libres > 0 ? 0 : this.gastadas[0] + MINUTO - Date.now())
      if (espera > 0) {
        await new Promise((s) => setTimeout(s, espera))
        continue
      }
      r.push(...(await this.pedirYa(textos.slice(r.length, r.length + Math.min(libres, POR_PETICION)), consulta)))
    }
    return r
  }

  private async pedirYa(textos: string[], consulta: (q: string) => string, otraVez = true): Promise<Pagina[]> {
    this.gastadas.push(...textos.map(() => Date.now()))
    const query = `query(${textos.map((_, i) => `$q${i}:String`).join(',')}){${textos.map((_, i) => `c${i}:${consulta(`$q${i}`)}`).join(' ')}}`
    const res = await this.f(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: Object.fromEntries(textos.map((n, i) => [`q${i}`, n])) }),
      signal: AbortSignal.timeout(20_000),
    })
    if (res.status === 429 && otraVez) {
      const ms = Math.min(90, Number(res.headers.get('retry-after')) || 60) * 1000
      this.parado = Date.now() + ms
      await new Promise((s) => setTimeout(s, ms))
      return this.pedirYa(textos, consulta, false)
    }
    if (!res.ok) throw new Error(`AniList: HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`)
    const { data } = (await res.json()) as { data: Record<string, Pagina> }
    return textos.map((_, i) => data?.[`c${i}`] ?? null)
  }
}
