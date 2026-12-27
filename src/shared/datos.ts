/**
 * Animes y personajes que usan los juegos. La lista es propia (`datos/datos.json` en el repo): se publica en
 * GitHub Pages y la app la descarga. Nunca lleva imágenes, como mucho enlaces.
 */

export type Papel = 'protagonista' | 'aliado' | 'rival' | 'mentor' | 'villano' | 'secundario'
export type Sexo = 'hombre' | 'mujer' | 'otro'

export type Anime = { id: string; nombre: string; alias: string[] }

export type Personaje = {
  /** `<anime>/<personaje>`, para que no choque con los de otros animes. */
  id: string
  nombre: string
  /** Id del anime. */
  anime: string
  imagen: string | null
  papel: Papel
  sexo: Sexo
  /** 1 = muy conocido … 5 = muy difícil */
  dificultad: number
  alias: string[]
}

export type Datos = {
  /** Fecha ISO en que se generó. */
  generado: string
  animes: Anime[]
  personajes: Personaje[]
}

export const datosVacios = (): Datos => ({ generado: '', animes: [], personajes: [] })

/** Resumen para enseñar en el panel. */
export type InfoDatos = {
  origen: 'internet' | 'cache' | 'incluidos' | 'ninguno'
  generado: string
  personajes: number
  animes: number
  error?: string
}
