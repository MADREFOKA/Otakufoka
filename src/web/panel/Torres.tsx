/** Panel de Las torres. Sirve también sin móviles: el presentador escribe las temáticas y apunta lo que se dice. */
import { useEffect, useState } from 'react'
import { buscarPersonaje, MIN_CUMPLEN, type Equipo, type VistaTorre, type VistaTorresControl } from '../../shared/juegos/torres'
import type { VistaControl } from '../../shared/protocolo'
import { PensarTematica } from '../comun/ElegirTematica'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { PresentadorJuega } from './PresentadorJuega'
import { Sala } from './Sala'
import { SelectorPersonajes } from './SelectorPersonajes'
import { useDatos } from './useDatos'

type Hacer = (x: unknown) => void
const OTRO = { 0: 1, 1: 0 } as const

function NombreEquipo({ e, q, a }: { e: VistaTorresControl; q: Equipo; a: Hacer }) {
  const [t, setT] = useState(e.nombres[q])
  useEffect(() => setT(e.nombres[q]), [e.nombres, q])
  return (
    <input
      className="campo font-semibold"
      maxLength={24}
      aria-label={`Nombre del equipo ${q + 1}`}
      placeholder={e.torres[q].equipo}
      value={t}
      onChange={(x) => setT(x.target.value)}
      onBlur={() => t !== e.nombres[q] && a({ t: 'nombre', equipo: q, nombre: t })}
      onKeyDown={(x) => x.key === 'Enter' && x.currentTarget.blur()}
    />
  )
}

function Equipos({ e, a }: { e: VistaTorresControl; a: Hacer }) {
  const n = e.equipos[0].length + e.equipos[1].length
  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {([0, 1] as const).map((q) => (
          <div key={q} className="space-y-2 rounded-lg border border-filo p-3">
            <NombreEquipo e={e} q={q} a={a} />
            <ul className="flex flex-wrap gap-1.5">
              {e.equipos[q].map((j) => (
                <li key={j.id}>
                  <button className="rounded-md border border-filo px-2.5 py-1 text-sm hover:border-white/25" onClick={() => a({ t: 'equipo', id: j.id, equipo: OTRO[q] })} title="Cambiar de equipo">
                    {j.nombre} {q === 0 ? '→' : '←'}
                  </button>
                </li>
              ))}
              {!e.equipos[q].length && <li className="text-sm text-niebla">{n ? 'Sin móviles: juega en voz alta.' : 'Sin móviles.'}</li>}
            </ul>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-3 text-sm text-niebla">
        {n ? 'Pulsa un nombre para cambiarlo de equipo.' : 'Se puede jugar sin móviles: tú escribes las temáticas y apuntas los personajes.'}
        {n > 2 && (
          <button className="underline" onClick={() => a({ t: 'mezclar' })}>
            Equipos al azar
          </button>
        )}
      </p>
    </div>
  )
}

function Torre({ e, q, t, a, juzga }: { e: VistaTorresControl; q: Equipo; t: VistaTorre; a: Hacer; juzga: boolean }) {
  const activa = e.fase === 'jugando' && e.turno === q
  return (
    <section className={`space-y-3 rounded-lg border p-3 ${activa ? 'border-oro' : 'border-filo'}`}>
      <div className="flex items-baseline gap-2">
        <h3 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{t.equipo}</h3>
        {activa && <span className="text-sm font-semibold text-oro">Le toca</span>}
        <span className="font-display text-3xl font-bold">{t.puntos}</span>
      </div>
      <p className="text-sm text-niebla">
        Su temática: {t.tematica ? <strong className="text-oro">{t.tematica}</strong> : t.lista ? 'oculta, porque juegas tú' : `la tiene que pensar ${e.torres[OTRO[q]].equipo}`}
      </p>
      {(['si', 'no'] as const).map((r) => {
        const l = [...t.dichos].reverse().filter((x) => x.respuesta === r || (r === 'no' && x.respuesta === 'duda'))
        return l.length ? (
          <div key={r}>
            <p className={`mb-1 text-sm font-semibold ${r === 'si' ? 'text-acierto' : 'text-fallo'}`}>{r === 'si' ? `Entran (${l.length})` : `No entran (${l.length})`}</p>
            <ul className="space-y-1">
              {l.map((x) => (
                <li key={x.n} className="flex items-center gap-2 rounded-lg bg-white/4 p-1.5">
                  <Imagen key={x.personaje.imagen} src={x.personaje.imagen} alt={x.personaje.nombre} className="size-9 shrink-0 rounded object-top text-base" />
                  <span className="min-w-0 flex-1 truncate">
                    {x.personaje.nombre}
                    {x.respuesta === 'duda' && <span className="ml-1.5 text-xs text-oro">sin ese dato</span>}
                  </span>
                  {e.fase === 'jugando' && juzga && (
                    <button className="shrink-0 text-sm text-niebla underline" onClick={() => a({ t: 'responder', torre: q, n: x.n, respuesta: r === 'si' ? 'no' : 'si' })} title="Corregir la respuesta">
                      {r === 'si' ? 'No entra' : 'Sí entra'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null
      })}
      {t.otros.length > 0 && <p className="text-sm text-niebla">También entraban: {t.otros.join(', ')}.</p>}
    </section>
  )
}

export function PanelTorres({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.torres as VistaTorresControl | undefined
  const d = useDatos(v.sistema.datos.revision)
  const [q, setQ] = useState('')
  const [escribir, setEscribir] = useState<Equipo | null>(null)
  const a: Hacer = (x) => enviar('torres', x)
  if (!e) return null
  const parado = e.fase === 'lobby' || e.fase === 'fin'
  const t = e.torres[e.turno]
  const pendiente = t.dichos.find((x) => x.respuesta === null)
  const intento = t.intento?.bien === null ? t.intento : null
  const encontrados = d && q ? buscarPersonaje(d, q).filter((x) => !t.dichos.some((y) => y.personaje.id === x.id)) : []
  // Si juega y las han pensado los equipos, contestan ellos.
  const juzga = !e.oculta || e.piensa === 'app'
  const decir = (x: { id?: string; nombre?: string }) => {
    a({ t: 'decir', ...x })
    setQ('')
  }
  const siNo = (si: () => void, no: () => void, x: string, y: string) => (
    <span className="ml-auto flex gap-2">
      <button className="boton border-acierto bg-acierto/20" onClick={si}>{x}</button>
      <button className="boton border-fallo bg-fallo/20" onClick={no}>{y}</button>
    </span>
  )
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-bold">Las torres</h2>
          <span className="text-sm text-niebla">{e.fase === 'lobby' ? 'Uno contra uno o por equipos' : e.meta ? `A ${e.meta} puntos` : 'Sin límite de puntos'}</span>
          {e.fase !== 'lobby' && (
            <button className="boton ml-auto" onClick={() => confirm('¿Terminar la partida? Los puntos vuelven a cero.') && a({ t: 'lobby' })}>
              Terminar partida
            </button>
          )}
        </div>

        {parado && (
          <>
            <Equipos e={e} a={a} />
            <div className="flex flex-wrap items-end gap-4">
              <label className="space-y-1">
                <span className="etiqueta block">Quién piensa las temáticas</span>
                <select className="campo w-auto" value={e.piensa} onChange={(x) => a({ t: 'config', piensa: x.target.value })}>
                  <option value="equipos">Cada equipo, la del rival</option>
                  <option value="app">La app, al azar</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="etiqueta block">Gana quien llegue a</span>
                <select className="campo w-auto" value={e.meta} onChange={(x) => a({ t: 'config', meta: Number(x.target.value) })}>
                  {[1, 2, 3, 5, 10].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? '1 punto' : `${n} puntos`}
                    </option>
                  ))}
                  <option value={0}>Sin límite</option>
                </select>
              </label>
              {e.piensa === 'app' && (
                <label className="flex min-h-9 items-center gap-2 text-sm">
                  <input type="checkbox" checked={e.doble} onChange={(x) => a({ t: 'config', doble: x.target.checked })} />
                  Difícil: juntar dos datos («rubios que usan espada»)
                </label>
              )}
            </div>
            {e.piensa === 'app' && <SelectorPersonajes v={v} s={e.seleccion} disponibles={e.disponibles} minimo={MIN_CUMPLEN * 3} onCambio={(seleccion) => a({ t: 'seleccion', seleccion })} />}
          </>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {parado && (
            <button className="boton boton-principal" disabled={!e.hayTematica} onClick={() => a({ t: e.fase === 'lobby' ? 'empezar' : 'otra' })}>
              {e.fase === 'lobby' ? 'Empezar' : e.campeon !== null ? 'Otra partida' : 'Siguiente ronda'}
            </button>
          )}
          {e.fase === 'jugando' && (
            <button className="boton" onClick={() => confirm('¿Enseñar las temáticas y acabar la ronda sin punto?') && a({ t: 'rendirse' })}>
              Enseñar las temáticas
            </button>
          )}
          <label className={`ml-auto flex items-center gap-2 text-sm text-niebla ${e.presentadorJuega ? 'opacity-50' : ''}`} title="Cuidado si los jugadores ven el directo">
            <input type="checkbox" checked={e.verTematica} disabled={e.presentadorJuega} onChange={(x) => a({ t: 'verTematica', ver: x.target.checked })} />
            OBS enseña las temáticas
          </label>
          <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves las temáticas hasta el final" />
        </div>
        {parado && !e.hayTematica && <p className="text-sm text-oro">Con esos personajes no salen temáticas. Quita temas o añade animes.</p>}

        {e.fase === 'fin' && (
          <p className="text-lg" role="status">
            <strong className="text-oro">{e.campeon !== null ? `¡Gana ${e.torres[e.campeon].equipo}!` : e.ganador !== null ? `Punto para ${e.torres[e.ganador].equipo}.` : 'Nadie se lleva el punto.'}</strong>
          </p>
        )}

        {e.fase === 'pensando' && (
          <div className="space-y-2">
            {([0, 1] as const).map((x) => {
              const quien = e.torres[OTRO[x]]
              return (
                <div key={x} className="rounded-lg border border-filo p-3">
                  <p className="flex flex-wrap items-center gap-2">
                    {e.torres[x].lista ? <span className="text-acierto">✓</span> : null}
                    <span>
                      <strong>{quien.equipo}</strong> {e.torres[x].lista ? 'ya ha pensado' : 'está pensando'} la temática de {e.torres[x].equipo}
                    </span>
                    {!e.torres[x].lista && escribir !== x && (
                      <button className="ml-auto text-sm text-niebla underline" onClick={() => setEscribir(x)}>
                        Escribirla aquí
                      </button>
                    )}
                  </p>
                  {!e.torres[x].lista && escribir === x && (
                    <div className="mt-3 max-w-md">
                      <PensarTematica
                        animes={d?.animes ?? []}
                        onLista={(tematica) => {
                          a({ t: 'tematica', torre: x, tematica })
                          setEscribir(null)
                        }}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {e.fase === 'jugando' &&
          (pendiente ? (
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-oro/50 p-4" role="status">
              <Imagen key={pendiente.personaje.imagen} src={pendiente.personaje.imagen} alt={pendiente.personaje.nombre} className="size-16 rounded object-top text-2xl" />
              <p className="text-lg">
                {t.equipo} dice <strong>{pendiente.personaje.nombre}</strong>. {juzga ? '¿Entra?' : `Contesta ${e.torres[OTRO[e.turno]].equipo}.`}
              </p>
              {juzga && siNo(() => a({ t: 'responder', torre: e.turno, n: pendiente.n, respuesta: 'si' }), () => a({ t: 'responder', torre: e.turno, n: pendiente.n, respuesta: 'no' }), 'Sí, entra', 'No entra')}
            </div>
          ) : intento ? (
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-oro/50 p-4" role="status">
              <p className="text-lg">
                {t.equipo} cree que es <strong>«{intento.texto}»</strong>
              </p>
              {juzga && siNo(() => a({ t: 'juzgar', torre: e.turno, n: intento.n, bien: true }), () => a({ t: 'juzgar', torre: e.turno, n: intento.n, bien: false }), '¡Es esa!', 'No es')}
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-filo p-4">
              <p className="text-lg">
                Le toca a <strong className="text-oro">{t.equipo}</strong>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="campo w-64"
                  type="search"
                  autoComplete="off"
                  aria-label="Apuntar un personaje dicho en voz alta"
                  placeholder="Apuntar un personaje…"
                  value={q}
                  onChange={(x) => setQ(x.target.value)}
                  onKeyDown={(x) => x.key === 'Enter' && encontrados[0] && decir({ id: encontrados[0].id })}
                />
                <button className="boton border-acierto bg-acierto/20" onClick={() => confirm(`¿${t.equipo} ha acertado su temática?`) && a({ t: 'acertado', equipo: e.turno })}>
                  Ha acertado la temática
                </button>
                <button className="boton" onClick={() => a({ t: 'pasar' })} title="Si ha fallado en voz alta">
                  Pasar el turno
                </button>
              </div>
              {q.trim() && (
                <div className="flex flex-wrap gap-1.5">
                  {encontrados.map((x) => (
                    <button key={x.id} className="boton min-h-8 text-sm" onClick={() => decir({ id: x.id })}>
                      {x.nombre} <span className="font-normal text-niebla">{x.anime}</span>
                    </button>
                  ))}
                  {t.tipo === 'libre' && (
                    <button className="boton min-h-8 text-sm" onClick={() => decir({ nombre: q.trim() })}>
                      Apuntar «{q.trim()}»
                    </button>
                  )}
                  {q.trim().length > 1 && !encontrados.length && t.tipo === 'lista' && <span className="text-sm text-niebla">No está en la lista, o ya lo han dicho.</span>}
                </div>
              )}
            </div>
          ))}

        {(e.fase === 'jugando' || e.fase === 'fin') && (
          <div className="grid gap-4 sm:grid-cols-2">
            {([0, 1] as const).map((x) => (
              <Torre key={x} e={e} q={x} t={e.torres[x]} a={a} juzga={juzga} />
            ))}
          </div>
        )}
        <p className="text-sm text-niebla">
          Por turnos, cada equipo dice un personaje y ve si sube a su torre, o prueba a adivinar la temática: si acierta, punto; si falla, pierde el turno.
        </p>
      </section>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
