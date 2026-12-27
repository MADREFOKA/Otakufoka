/** Buscador de animes y personajes, y formulario para añadir los propios o cambiar los de la lista. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { CAMPOS, contarEtiquetas, etiquetas, nombreValor, valoresDe, type Campo, type IdCampo } from '../../shared/campos'
import { crearId, type Anime, type Personaje } from '../../shared/datos'
import type { VistaControl } from '../../shared/protocolo'
import { normalizar } from '../../shared/texto'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { BotonSubir } from './Medios'
import { useDatos, type DatosConImagenes } from './useDatos'

const FAMA = ['', 'Muy conocido', 'Conocido', 'Algo conocido', 'Poco conocido', 'Muy difícil']
const POR_PAGINA = 60

export function PanelPersonajes({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const d = useDatos(v.sistema.datos.revision)
  const [ver, setVer] = useState<'personajes' | 'animes'>('personajes')
  const [abierto, setAbierto] = useState<Personaje | null>(null)
  const [anime, setAnime] = useState<Anime | null>(null)
  /** Los que quedan por revisar, al ir uno a uno. */
  const [cola, setCola] = useState<string[]>([])
  if (!d) return <p className="text-niebla">Cargando la lista…</p>
  const nuevo = (): Personaje => ({
    id: `mio-${Date.now().toString(36)}`, nombre: '', anime: '', imagen: null, dificultad: 2, alias: [], papel: null, sexo: null, edad: null, especie: null,
    pelo: [], poderes: [], armas: [], oficios: [], rasgos: [], caracter: [],
  })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(['personajes', 'animes'] as const).map((x) => (
          <button key={x} className="boton" aria-pressed={ver === x} style={ver === x ? { borderColor: 'var(--marca)' } : undefined} onClick={() => setVer(x)}>
            {x === 'personajes' ? `Personajes (${d.personajes.length})` : `Animes (${d.animes.length})`}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button className="boton" onClick={() => setAnime({ id: '', nombre: '', alias: [] })}>
            Añadir anime
          </button>
          <button className="boton boton-principal" onClick={() => setAbierto(nuevo())}>
            Añadir personaje
          </button>
        </div>
      </div>
      {ver === 'personajes' ? <Buscador d={d} enviar={enviar} alAbrir={setAbierto} alRevisar={setCola} /> : <Animes d={d} alAbrir={setAnime} />}
      {d.mios.length > 0 && (
        <p className="text-sm text-niebla">
          Tus cambios se guardan en tu PC.{' '}
          <button className="underline" onClick={() => descargar('otakufoka-mis-cambios.json', JSON.stringify(d.misDatos, null, 1))}>
            Descargar mis cambios
          </button>{' '}
          para pasarlos a la lista de todos.
        </p>
      )}
      {d.quitados.length > 0 && (
        <details className="panel p-4">
          <summary className="cursor-pointer font-semibold">Quitados de la lista ({d.quitados.length})</summary>
          <ul className="mt-3 flex flex-wrap gap-2">
            {d.quitados.map((x) => (
              <li key={x.id}>
                <button className="boton min-h-8 text-sm" onClick={() => enviar(null, { t: 'restaurarDato', id: x.id })}>
                  {x.nombre} · Recuperar
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {abierto && !cola.length && <Ficha key={abierto.id} p={abierto} d={d} enviar={enviar} alCerrar={() => setAbierto(null)} />}
      {(() => {
        const p = cola.length ? d.personajes.find((x) => x.id === cola[0]) : undefined
        return p ? <Ficha key={p.id} p={p} d={d} enviar={enviar} quedan={cola.length} alSeguir={() => setCola((l) => l.slice(1))} alCerrar={() => setCola([])} /> : null
      })()}
      {anime && <FichaAnime key={anime.id} a={anime} d={d} enviar={enviar} alCerrar={() => setAnime(null)} />}
    </div>
  )
}

/** Pide las imágenes de las fichas que se quedan un momento en pantalla (al pasar rápido no se piden). */
function usePedirVisibles(enviar: Enviar, clave: unknown) {
  const ref = useRef<HTMLUListElement>(null)
  const pedidas = useRef(new Set<string>())
  useEffect(() => {
    if (!ref.current) return
    const enPantalla = new Set<string>()
    let t: ReturnType<typeof setTimeout>
    const o = new IntersectionObserver((l) => {
      for (const x of l) {
        const id = (x.target as HTMLElement).dataset.pedir!
        if (x.isIntersecting) enPantalla.add(id)
        else enPantalla.delete(id)
      }
      clearTimeout(t)
      t = setTimeout(() => {
        const ids = [...enPantalla].filter((id) => !pedidas.current.has(id))
        for (const id of ids) pedidas.current.add(id)
        if (ids.length) enviar(null, { t: 'buscarImagenes', ids })
      }, 500)
    })
    for (const x of ref.current.querySelectorAll('[data-pedir]')) o.observe(x)
    return () => {
      clearTimeout(t)
      o.disconnect()
    }
  }, [enviar, clave])
  return ref
}

function descargar(nombre: string, texto: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/** Fama en un toque: 1 = muy conocido … 5 = muy difícil. */
function Fama({ p, enviar }: { p: Personaje; enviar: Enviar }) {
  return (
    <span className="flex shrink-0 flex-col items-center gap-1" role="group" aria-label={`Lo conocido que es ${p.nombre}`}>
      <span className="flex overflow-hidden rounded-md border border-filo">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            title={FAMA[n]}
            aria-label={FAMA[n]}
            aria-pressed={p.dificultad === n}
            onClick={() => p.dificultad !== n && enviar(null, { t: 'guardarPersonaje', personaje: { ...p, dificultad: n } })}
            className={`h-7 w-6 text-sm ${p.dificultad === n ? 'bg-oro font-bold text-mar' : 'text-niebla hover:bg-white/10 hover:text-papel'}`}
          >
            {n}
          </button>
        ))}
      </span>
      <span className="text-[0.6875rem] leading-none text-niebla">{FAMA[p.dificultad]}</span>
    </span>
  )
}

function Buscador({ d, enviar, alAbrir, alRevisar }: { d: DatosConImagenes; enviar: Enviar; alAbrir: (p: Personaje) => void; alRevisar: (ids: string[]) => void }) {
  const [texto, setTexto] = useState('')
  const [anime, setAnime] = useState('')
  const [fama, setFama] = useState(5)
  const [soloMios, setSoloMios] = useState(false)
  const [sinRevisar, setSinRevisar] = useState(false)
  const revisados = useMemo(() => new Set(d.revisados), [d])
  const [filtros, setFiltros] = useState<Partial<Record<IdCampo, string>>>({})
  const [max, setMax] = useState(POR_PAGINA)
  const animes = useMemo(() => new Map(d.animes.map((a) => [a.id, a])), [d])
  const mios = useMemo(() => new Set(d.mios), [d])
  const cuantos = useMemo(() => contarEtiquetas(d.personajes), [d])
  const lista = useMemo(() => {
    const q = normalizar(texto)
    const pide = Object.entries(filtros).filter(([, x]) => x).map(([c, x]) => `${c}:${x}`)
    return d.personajes
      .filter((p) => {
        if (anime && p.anime !== anime) return false
        if (p.dificultad > fama || (soloMios && !mios.has(p.id)) || (sinRevisar && revisados.has(p.id))) return false
        if (pide.length) {
          const e = etiquetas(p)
          if (!pide.every((x) => e.includes(x))) return false
        }
        const a = animes.get(p.anime)
        return !q || [p.nombre, ...p.alias, a?.nombre ?? '', ...(a?.alias ?? [])].some((x) => normalizar(x).includes(q))
      })
      .sort((a, b) => a.dificultad - b.dificultad || a.nombre.localeCompare(b.nombre, 'es'))
  }, [d, texto, anime, fama, soloMios, sinRevisar, filtros, animes, mios, revisados])
  useEffect(() => setMax(POR_PAGINA), [texto, anime, fama, soloMios, sinRevisar, filtros])
  const pendientes = lista.filter((p) => !revisados.has(p.id)).map((p) => p.id)
  const visibles = useMemo(() => lista.slice(0, max), [lista, max])
  const ref = usePedirVisibles(enviar, visibles)
  const hayFiltros = !!(texto || anime || fama < 5 || soloMios || sinRevisar || Object.values(filtros).some(Boolean))
  return (
    <section className="panel space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="etiqueta">Buscar</span>
          <input className="campo" type="search" placeholder="Nombre, alias o anime" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Anime</span>
          <select className="campo" value={anime} onChange={(e) => setAnime(e.target.value)}>
            <option value="">Todos</option>
            {porNombre(d.animes).map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Lo conocido que es</span>
          <select className="campo" value={fama} onChange={(e) => setFama(Number(e.target.value))}>
            <option value={5}>Todos</option>
            <option value={3}>Hasta «Algo conocido»</option>
            <option value={2}>Hasta «Conocido»</option>
            <option value={1}>Solo «Muy conocido»</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {CAMPOS.map((c) => (
          <label key={c.id} className="space-y-1">
            <span className="etiqueta">{c.nombre}</span>
            <select
              className="campo"
              style={filtros[c.id] ? { borderColor: 'var(--oro)' } : undefined}
              value={filtros[c.id] ?? ''}
              onChange={(e) => setFiltros((f) => ({ ...f, [c.id]: e.target.value }))}
            >
              <option value="">Cualquiera</option>
              {c.valores.map(([id, nombre]) => {
                const n = cuantos.get(`${c.id}:${id}`) ?? 0
                return n || filtros[c.id] === id ? (
                  <option key={id} value={id}>
                    {nombre} ({n})
                  </option>
                ) : null
              })}
            </select>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <strong role="status">{lista.length === 1 ? '1 personaje' : `${lista.length} personajes`}</strong>
        <label className="flex items-center gap-2 text-niebla">
          <input type="checkbox" checked={soloMios} onChange={(e) => setSoloMios(e.target.checked)} />
          Solo los míos o cambiados
        </label>
        <label className="flex items-center gap-2 text-niebla">
          <input type="checkbox" checked={sinRevisar} onChange={(e) => setSinRevisar(e.target.checked)} />
          Solo sin revisar ({d.personajes.length - d.personajes.filter((p) => revisados.has(p.id)).length})
        </label>
        {hayFiltros && (
          <button
            className="text-niebla underline"
            onClick={() => {
              setTexto('')
              setAnime('')
              setFama(5)
              setSoloMios(false)
              setSinRevisar(false)
              setFiltros({})
            }}
          >
            Quitar filtros
          </button>
        )}
        <button className="boton ml-auto min-h-8 text-sm" disabled={!pendientes.length} onClick={() => alRevisar(pendientes)} title="Abre las fichas de esta búsqueda una detrás de otra">
          Revisar uno a uno ({pendientes.length})
        </button>
      </div>
      {lista.length ? (
        <ul ref={ref} className="grid gap-2 sm:grid-cols-2">
          {visibles.map((p) => (
            <li key={p.id} data-pedir={p.imagen || d.imagenes[p.id] ? undefined : p.id} className="flex items-center gap-2 rounded-lg border border-filo pr-2 hover:border-white/25">
              <button className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left" onClick={() => alAbrir(p)}>
                <Imagen key={p.imagen ?? d.imagenes[p.id]} src={p.imagen ?? d.imagenes[p.id] ?? null} alt={p.nombre} className="size-12 shrink-0 rounded object-top text-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {p.nombre}
                    {revisados.has(p.id) && <span className="ml-1.5 text-xs text-acierto" title="Revisado">✓</span>}
                    {mios.has(p.id) && <span className="ml-2 text-xs font-medium text-oro">{p.id.startsWith('mio-') ? 'tuyo' : 'cambiado'}</span>}
                  </span>
                  <span className="block truncate text-sm text-niebla">{animes.get(p.anime)?.nombre}</span>
                  <span className="block truncate text-xs text-niebla">{resumen(p)}</span>
                </span>
              </button>
              <Fama p={p} enviar={enviar} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-niebla">Ningún personaje cumple todo eso. Quita algún filtro.</p>
      )}
      {lista.length > max && (
        <button className="boton" onClick={() => setMax(max + POR_PAGINA)}>
          Ver más ({lista.length - max})
        </button>
      )}
    </section>
  )
}

const porNombre = (l: Anime[]) => [...l].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
const resumen = (p: Personaje) =>
  (['pelo', 'poderes', 'armas', 'oficios'] as const)
    .flatMap((c) => valoresDe(p, c).filter((x) => !['sin', 'ninguna', 'otra'].includes(x)).map((x) => (c === 'pelo' && x !== 'calvo' ? `pelo ${nombreValor(c, x).toLowerCase()}` : nombreValor(c, x).toLowerCase())))
    .join(' · ')

function Dialogo({ titulo, alCerrar, children, pie }: { titulo: string; alCerrar: () => void; children: React.ReactNode; pie: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onClose={alCerrar} className="m-auto w-[min(48rem,calc(100vw-2rem))] rounded-xl border border-filo bg-tinta p-0 text-papel shadow-2xl backdrop:bg-black/70" aria-labelledby="dialogo-titulo">
      <div className="flex items-center gap-3 border-b border-filo px-6 py-4">
        <h2 id="dialogo-titulo" className="font-display text-2xl font-bold">
          {titulo}
        </h2>
        <button className="boton ml-auto" onClick={() => ref.current?.close()}>
          Cerrar
        </button>
      </div>
      <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-5">{children}</div>
      <div className="flex flex-wrap items-center gap-2 border-t border-filo px-6 py-4">{pie}</div>
    </dialog>
  )
}

function Opciones({ c, p, poner }: { c: Campo; p: Personaje; poner: (x: Partial<Personaje>) => void }) {
  const v = valoresDe(p, c.id)
  if (!c.varios)
    return (
      <label className="space-y-1">
        <span className="etiqueta">{c.nombre}</span>
        <select className="campo" value={v[0] ?? ''} onChange={(e) => poner({ [c.id]: e.target.value || null })}>
          <option value="">Sin poner</option>
          {c.valores.map(([id, nombre]) => (
            <option key={id} value={id}>
              {nombre}
            </option>
          ))}
        </select>
      </label>
    )
  return (
    <fieldset className="space-y-1.5">
      <legend className="etiqueta">{c.nombre}</legend>
      <div className="flex flex-wrap gap-1.5">
        {c.valores.map(([id, nombre]) => {
          const on = v.includes(id)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => poner({ [c.id]: on ? v.filter((x) => x !== id) : [...v, id] })}
              className={`rounded-md border px-2.5 py-1 text-sm ${on ? 'border-oro bg-oro/15 text-papel' : 'border-filo text-niebla hover:text-papel'}`}
            >
              {nombre}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

const separar = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

function Ficha({ p: inicial, d, enviar, alCerrar, quedan, alSeguir }: {
  p: Personaje
  d: DatosConImagenes
  enviar: Enviar
  alCerrar: () => void
  /** Al revisar uno a uno: cuántos faltan y pasar al siguiente. */
  quedan?: number
  alSeguir?: () => void
}) {
  const [p, setP] = useState(inicial)
  const [alias, setAlias] = useState(inicial.alias.join(', '))
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const nuevo = !d.personajes.some((x) => x.id === p.id)
  const cambiado = !p.id.startsWith('mio-') && d.mios.includes(p.id)
  const poner = (x: Partial<Personaje>) => setP((y) => ({ ...y, ...x }))
  const encontrada = d.imagenes[p.id]
  // Al abrir uno sin imagen, la app la busca.
  useEffect(() => {
    if (!nuevo && !inicial.imagen && !encontrada) enviar(null, { t: 'buscarImagenes', ids: [inicial.id] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const src = p.imagen ?? encontrada ?? null
  const guardar = () => {
    if (!p.nombre.trim()) return setError('Escribe el nombre.')
    if (!p.anime) return setError('Elige el anime. Si no está, añádelo antes con «Añadir anime».')
    if (p.imagen && !/^(https:\/\/\S+|\/medios\/\S+)$/.test(p.imagen)) return setError('El enlace de la imagen tiene que empezar por https://')
    enviar(null, { t: 'guardarPersonaje', personaje: { ...p, nombre: p.nombre.trim(), alias: separar(alias) } })
    if (alSeguir) {
      enviar(null, { t: 'revisado', id: p.id, si: true })
      alSeguir()
    } else alCerrar()
  }
  return (
    <Dialogo
      titulo={nuevo ? 'Personaje nuevo' : quedan ? `${inicial.nombre} · quedan ${quedan}` : inicial.nombre}
      alCerrar={alCerrar}
      pie={
        <>
          {!nuevo && (
            <button
              className="boton"
              onClick={() => {
                if (!confirm(p.id.startsWith('mio-') ? `¿Borrar a ${inicial.nombre}?` : `¿Quitar a ${inicial.nombre}? Dejará de salir en los juegos; lo puedes recuperar abajo del todo.`)) return
                enviar(null, { t: 'quitarDato', id: p.id })
                ;(alSeguir ?? alCerrar)()
              }}
            >
              Quitar
            </button>
          )}
          {cambiado && (
            <button
              className="boton"
              onClick={() => {
                enviar(null, { t: 'restaurarDato', id: p.id })
                alCerrar()
              }}
            >
              Dejar como venía
            </button>
          )}
          {error && (
            <span className="text-sm text-oro" role="alert">
              {error}
            </span>
          )}
          {alSeguir && (
            <button className="boton ml-auto" onClick={alSeguir}>
              Saltar
            </button>
          )}
          <button className={`boton boton-principal ${alSeguir ? '' : 'ml-auto'}`} onClick={guardar} disabled={subiendo}>
            {alSeguir ? 'Está bien, siguiente' : 'Guardar'}
          </button>
        </>
      }
    >
      <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
        <div className="space-y-2">
          <Imagen key={src} src={src} alt={p.nombre || '?'} className="aspect-[3/4] w-full rounded-lg object-top text-6xl" />
          <BotonSubir className="w-full" nombre={crearId(p.nombre || 'personaje')} onSubida={(n) => poner({ imagen: `/medios/${encodeURIComponent(n)}` })} onError={setError} onOcupado={setSubiendo} />
          {p.imagen && (
            <button className="w-full text-sm text-niebla underline" onClick={() => poner({ imagen: null })}>
              Quitar la mía
            </button>
          )}
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="etiqueta">Nombre</span>
              <input className="campo" maxLength={60} value={p.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
            </label>
            <label className="space-y-1">
              <span className="etiqueta">Anime</span>
              <select className="campo" value={p.anime} onChange={(e) => poner({ anime: e.target.value })}>
                <option value="">Elige uno…</option>
                {porNombre(d.animes).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="etiqueta">Otros nombres (separados por comas)</span>
              <input className="campo" value={alias} onChange={(e) => setAlias(e.target.value)} />
            </label>
            <label className="space-y-1">
              <span className="etiqueta">Lo conocido que es</span>
              <select className="campo" value={p.dificultad} onChange={(e) => poner({ dificultad: Number(e.target.value) })}>
                {FAMA.map((t, i) => (i ? <option key={i} value={i}>{t}</option> : null))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="etiqueta">Enlace a una imagen (opcional; si no, la busca la app)</span>
              <input className="campo" type="url" placeholder="https://…" value={p.imagen?.startsWith('/medios/') ? '' : (p.imagen ?? '')} onChange={(e) => poner({ imagen: e.target.value.trim() || null })} />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            {CAMPOS.filter((c) => !c.varios).map((c) => (
              <Opciones key={c.id} c={c} p={p} poner={poner} />
            ))}
          </div>
        </div>
      </div>
      {CAMPOS.filter((c) => c.varios).map((c) => (
        <Opciones key={c.id} c={c} p={p} poner={poner} />
      ))}
    </Dialogo>
  )
}

function Animes({ d, alAbrir }: { d: DatosConImagenes; alAbrir: (a: Anime) => void }) {
  const [texto, setTexto] = useState('')
  const n = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of d.personajes) m.set(p.anime, (m.get(p.anime) ?? 0) + 1)
    return m
  }, [d])
  const q = normalizar(texto)
  const lista = porNombre(d.animes).filter((a) => !q || [a.nombre, ...a.alias].some((x) => normalizar(x).includes(q)))
  return (
    <section className="panel space-y-4 p-5">
      <input className="campo" type="search" placeholder="Buscar anime" aria-label="Buscar anime" value={texto} onChange={(e) => setTexto(e.target.value)} />
      {lista.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {lista.map((a) => (
            <li key={a.id}>
              <button className="flex w-full items-baseline gap-3 rounded-lg border border-filo px-3 py-2 text-left hover:border-white/25" onClick={() => alAbrir(a)}>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {a.nombre}
                  {d.mios.includes(a.id) && <span className="ml-2 text-xs font-medium text-oro">{a.id.startsWith('mio-') ? 'tuyo' : 'cambiado'}</span>}
                </span>
                <span className="text-sm text-niebla">{n.get(a.id) ?? 0} personajes</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-niebla">Ese anime no está. Añádelo con «Añadir anime».</p>
      )}
    </section>
  )
}

function FichaAnime({ a, d, enviar, alCerrar }: { a: Anime; d: DatosConImagenes; enviar: Enviar; alCerrar: () => void }) {
  const [nombre, setNombre] = useState(a.nombre)
  const [alias, setAlias] = useState(a.alias.join(', '))
  const [error, setError] = useState('')
  const n = d.personajes.filter((p) => p.anime === a.id).length
  const mio = a.id.startsWith('mio-')
  return (
    <Dialogo
      titulo={a.id ? a.nombre : 'Anime nuevo'}
      alCerrar={alCerrar}
      pie={
        <>
          {a.id && (
            <button
              className="boton"
              onClick={() => {
                if (!confirm(mio ? `¿Borrar ${a.nombre} y sus ${n} personajes?` : `¿Quitar ${a.nombre}? Sus ${n} personajes dejarán de salir en los juegos; lo puedes recuperar abajo del todo.`)) return
                enviar(null, { t: 'quitarDato', id: a.id })
                alCerrar()
              }}
            >
              Quitar
            </button>
          )}
          {!mio && d.mios.includes(a.id) && (
            <button
              className="boton"
              onClick={() => {
                enviar(null, { t: 'restaurarDato', id: a.id })
                alCerrar()
              }}
            >
              Dejar como venía
            </button>
          )}
          {error && (
            <span className="text-sm text-oro" role="alert">
              {error}
            </span>
          )}
          <button
            className="boton boton-principal ml-auto"
            onClick={() => {
              const t = nombre.trim()
              if (!t) return setError('Escribe el nombre.')
              if (d.animes.some((x) => x.id !== a.id && normalizar(x.nombre) === normalizar(t))) return setError('Ese anime ya está en la lista.')
              enviar(null, { t: 'guardarAnime', anime: { id: a.id || `mio-${crearId(t)}`, nombre: t, alias: separar(alias) } })
              alCerrar()
            }}
          >
            Guardar
          </button>
        </>
      }
    >
      <label className="block space-y-1">
        <span className="etiqueta">Nombre</span>
        <input className="campo" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="etiqueta">Otros nombres (separados por comas)</span>
        <input className="campo" value={alias} onChange={(e) => setAlias(e.target.value)} />
      </label>
      <p className="text-sm text-niebla">Pon también el título en inglés o japonés: la app lo usa para encontrar las imágenes de sus personajes.</p>
    </Dialogo>
  )
}
