/** Elegir de qué personajes se juega: tema, animes y lo conocidos que son. Lo usan los dos juegos. */
import { useMemo, useState } from 'react'
import { CAMPOS, contarEtiquetas, nombreValor, type IdCampo } from '../../shared/campos'
import type { Fama, Seleccion } from '../../shared/juegos/seleccion'
import type { VistaControl } from '../../shared/protocolo'
import { normalizar } from '../../shared/texto'
import { useDatos } from './useDatos'

const FAMAS: [Fama, string][] = [[1, 'Muy conocidos'], [2, 'Conocidos'], [3, 'Algo conocidos'], [5, 'Todos']]

const TEMAS: [string, string][] = [
  ['pelo:rubio', 'Rubios'], ['pelo:blanco', 'Pelo blanco'], ['pelo:pelirrojo', 'Pelirrojos'], ['armas:espada', 'Con espada'], ['armas:pistola', 'Con armas de fuego'],
  ['poderes:fuego', 'Fuego'], ['poderes:rayo', 'Rayo'], ['poderes:hielo', 'Hielo'], ['poderes:sin', 'Sin poderes'], ['papel:protagonista', 'Protagonistas'], ['papel:villano', 'Villanos'],
  ['sexo:mujer', 'Chicas'], ['oficios:deportista', 'Deportistas'], ['rasgos:gafas', 'Con gafas'], ['caracter:comilon', 'Comilones'],
]

const chip = (on: boolean) => `rounded-md border px-2.5 py-1 text-sm disabled:opacity-50 ${on ? 'border-oro bg-oro/15 text-papel' : 'border-filo text-niebla hover:text-papel'}`
const alternar = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])

export function SelectorPersonajes({ v, s, disponibles, minimo, onCambio }: {
  v: VistaControl
  s: Seleccion
  disponibles: number
  /** Los que hacen falta para empezar. */
  minimo: number
  onCambio: (x: Partial<Seleccion>) => void
}) {
  const d = useDatos(v.sistema.datos.revision)
  const [texto, setTexto] = useState('')
  const cuantos = useMemo(() => contarEtiquetas(d?.personajes ?? []), [d])
  const animes = useMemo(() => {
    const n = new Map<string, number>()
    for (const p of d?.personajes ?? []) n.set(p.anime, (n.get(p.anime) ?? 0) + 1)
    return [...(d?.animes ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((a) => ({ ...a, n: n.get(a.id) ?? 0 }))
  }, [d])
  const q = normalizar(texto)
  const otros = s.tema.filter((e) => !TEMAS.some(([t]) => t === e))
  return (
    <fieldset className="space-y-3 rounded-lg border border-filo p-4">
      <legend className="px-1.5 font-semibold">De qué personajes</legend>

      <div className="space-y-1.5">
        <p className="etiqueta">Tema</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={chip(!s.tema.length)} aria-pressed={!s.tema.length} onClick={() => onCambio({ tema: [] })}>
            Sin tema
          </button>
          {TEMAS.map(([e, t]) => (
            <button key={e} type="button" className={chip(s.tema.includes(e))} aria-pressed={s.tema.includes(e)} onClick={() => onCambio({ tema: alternar(s.tema, e) })}>
              {t}
            </button>
          ))}
          {otros.map((e) => {
            const [c, x] = e.split(':') as [IdCampo, string]
            return (
              <button key={e} type="button" className={chip(true)} aria-pressed onClick={() => onCambio({ tema: alternar(s.tema, e) })}>
                {CAMPOS.find((y) => y.id === c)?.nombre}: {nombreValor(c, x)} ✕
              </button>
            )
          })}
          <select
            className="campo min-h-8 w-auto py-0 text-sm"
            aria-label="Añadir otro tema"
            value=""
            onChange={(e) => e.target.value && !s.tema.includes(e.target.value) && onCambio({ tema: [...s.tema, e.target.value] })}
          >
            <option value="">Otro tema…</option>
            {CAMPOS.map((c) => (
              <optgroup key={c.id} label={c.nombre}>
                {c.valores.map(([id, nombre]) => {
                  const n = cuantos.get(`${c.id}:${id}`)
                  return n ? (
                    <option key={id} value={`${c.id}:${id}`}>
                      {nombre} ({n})
                    </option>
                  ) : null
                })}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      <details className="space-y-2">
        <summary className="cursor-pointer text-sm">
          <span className="etiqueta">Animes: </span>
          <strong>{s.animes.length ? (s.animes.length > 3 ? `${s.animes.length} elegidos` : s.animes.map((id) => animes.find((a) => a.id === id)?.nombre ?? id).join(', ')) : 'todos'}</strong>
          <span className="ml-2 text-niebla underline">Elegir</span>
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input className="campo w-56" type="search" placeholder="Buscar anime" aria-label="Buscar anime" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="button" className="boton min-h-8 text-sm" disabled={!s.animes.length} onClick={() => onCambio({ animes: [] })}>
            Todos
          </button>
        </div>
        <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
          {animes
            .filter((a) => !q || [a.nombre, ...a.alias].some((x) => normalizar(x).includes(q)))
            .map((a) => (
              <button key={a.id} type="button" className={chip(s.animes.includes(a.id))} aria-pressed={s.animes.includes(a.id)} onClick={() => onCambio({ animes: alternar(s.animes, a.id) })}>
                {a.nombre} <span className="text-xs text-niebla">{a.n}</span>
              </button>
            ))}
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="etiqueta mr-1">Lo conocidos que son</span>
        {FAMAS.map(([n, t]) => (
          <button key={n} type="button" className={chip(s.dificultad === n)} aria-pressed={s.dificultad === n} onClick={() => onCambio({ dificultad: n })}>
            {t}
          </button>
        ))}
      </div>

      <p className={`text-sm ${disponibles < minimo ? 'text-oro' : 'text-niebla'}`} role="status">
        {disponibles < minimo
          ? `Solo hay ${disponibles} ${disponibles === 1 ? 'personaje' : 'personajes'} así y hacen falta ${minimo}. Quita algún tema, añade animes o elige «Todos».`
          : `Pueden salir ${disponibles} personajes.`}
      </p>
    </fieldset>
  )
}
