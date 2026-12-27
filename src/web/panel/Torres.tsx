/** Panel de Las torres. Sirve también sin móviles: el presentador apunta lo que se dice en voz alta. */
import { useState } from 'react'
import { buscarPersonaje, MIN_CUMPLEN, type VistaTorresControl } from '../../shared/juegos/torres'
import type { VistaControl } from '../../shared/protocolo'
import { PensarTematica } from '../comun/ElegirTematica'
import { Imagen } from '../comun/Imagen'
import type { Enviar } from './main'
import { PresentadorJuega } from './PresentadorJuega'
import { Sala } from './Sala'
import { SelectorPersonajes } from './SelectorPersonajes'
import { useDatos } from './useDatos'

export function PanelTorres({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const e = v.control.torres as VistaTorresControl | undefined
  const d = useDatos(v.sistema.datos.revision)
  const [q, setQ] = useState('')
  const a = (x: unknown) => enviar('torres', x)
  if (!e) return null
  const parado = e.fase === 'lobby' || e.fase === 'fin'
  const conectados = v.sala.jugadores.filter((j) => j.conectado)
  const pensador = conectados.some((j) => j.id === e.piensa)
  const jugadorPiensa = e.piensa !== 'app' && e.piensa !== 'presentador'
  const puede = e.hayTematica && (!jugadorPiensa || pensador)
  const pendiente = e.dichos.find((x) => x.respuesta === null)
  const intento = e.intentos.find((x) => x.bien === null)
  const encontrados = d && q ? buscarPersonaje(d, q).filter((x) => !e.dichos.some((y) => y.personaje.id === x.id)) : []
  // Si juega y la temática es libre, contesta quien la ha pensado, no él.
  const juzga = !e.oculta || e.piensa === 'app'
  const decir = (x: { id?: string; nombre?: string }) => {
    a({ t: 'decir', ...x })
    setQ('')
  }
  return (
    <div className="space-y-4">
      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-xl font-bold">Las torres</h2>
          <span className="text-sm text-niebla">{parado ? `${conectados.length} móviles conectados (se puede jugar sin ninguno)` : `${e.dichos.length} personajes dichos`}</span>
          {e.fase !== 'lobby' && (
            <button className="boton ml-auto" onClick={() => (e.fase === 'fin' || confirm('¿Dejar esta partida?')) && a({ t: 'lobby' })}>
              {e.fase === 'fin' ? 'Cambiar opciones' : 'Terminar partida'}
            </button>
          )}
        </div>

        {parado && (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <label className="space-y-1">
                <span className="etiqueta">Quién piensa la temática</span>
                <select className="campo w-auto" value={jugadorPiensa && !pensador ? '' : e.piensa} onChange={(x) => x.target.value && a({ t: 'config', piensa: x.target.value })}>
                  {jugadorPiensa && !pensador && <option value="">(se ha desconectado)</option>}
                  <option value="app">La app, al azar</option>
                  <option value="presentador">Yo, el presentador</option>
                  {conectados.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.nombre}
                    </option>
                  ))}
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
          {e.fase === 'lobby' && (
            <button className="boton boton-principal" disabled={!puede} onClick={() => a({ t: 'empezar' })}>
              Empezar
            </button>
          )}
          {e.fase === 'fin' && (
            <button className="boton boton-principal" disabled={!puede} onClick={() => a({ t: 'otra' })}>
              Otra partida{jugadorPiensa ? ' (piensa el siguiente)' : ''}
            </button>
          )}
          {e.fase === 'jugando' && (
            <button className="boton" onClick={() => confirm('¿Enseñar la temática y terminar?') && a({ t: 'rendirse' })}>
              Enseñar la temática
            </button>
          )}
          <label className={`ml-auto flex items-center gap-2 text-sm text-niebla ${e.presentadorJuega ? 'opacity-50' : ''}`}>
            <input type="checkbox" checked={e.verTematica} disabled={e.presentadorJuega} onChange={(x) => a({ t: 'verTematica', ver: x.target.checked })} />
            OBS enseña la temática
          </label>
          {e.piensa !== 'presentador' && <PresentadorJuega si={e.presentadorJuega} onCambio={(si) => a({ t: 'presentadorJuega', si })} texto="no ves la temática hasta el final" />}
        </div>
        {parado && !puede && <p className="text-sm text-oro">{e.hayTematica ? 'Quien iba a pensar no está conectado: elige a otro.' : 'Con esos personajes no sale ninguna temática. Quita temas o añade animes.'}</p>}

        {e.fase === 'pensando' &&
          (e.piensa === 'presentador' ? (
            <div className="max-w-md rounded-lg border border-filo p-4">
              <p className="mb-3 font-semibold">Piensa una temática</p>
              <PensarTematica animes={d?.animes ?? []} onLista={(tematica) => a({ t: 'tematica', tematica })} />
            </div>
          ) : (
            <p className="text-lg">
              <strong className="text-oro">{e.jugadores.find((j) => j.id === e.piensa)?.nombre}</strong> está pensando la temática en su móvil…
            </p>
          ))}

        {(e.fase === 'jugando' || e.fase === 'fin') && (
          <div className="space-y-4">
            <p className="text-lg">
              Temática: {e.oculta ? <span className="text-niebla">oculta, porque juegas tú</span> : <strong className="text-oro">{e.texto}</strong>}
              {e.fase === 'fin' && <span className="ml-2">{e.ganador ? `La ha adivinado ${e.ganador}.` : ''}</span>}
            </p>
            {e.fase === 'fin' && e.otros.length > 0 && <p className="text-sm text-niebla">También entraban: {e.otros.join(', ')}.</p>}
          </div>
        )}

        {e.fase === 'jugando' && (
          <>
            {e.adivinan.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="etiqueta mr-1">Le toca a</span>
                {e.adivinan.map((j, i) => (
                  <button key={j.id} aria-pressed={e.toca === j.id} className={`rounded-md border px-2.5 py-1 text-sm ${e.toca === j.id ? 'border-oro bg-oro/15' : 'border-filo text-niebla hover:text-papel'}`} onClick={() => a({ t: 'turno', i })}>
                    {j.nombre}
                  </button>
                ))}
              </div>
            )}

            {pendiente ? (
              <div className="flex flex-wrap items-center gap-4 rounded-lg border border-oro/50 p-4" role="status">
                <Imagen key={pendiente.personaje.imagen} src={pendiente.personaje.imagen} alt={pendiente.personaje.nombre} className="size-16 rounded object-top text-2xl" />
                <p className="text-lg">
                  {pendiente.quien && `${pendiente.quien} dice `}
                  <strong>{pendiente.personaje.nombre}</strong>. {juzga ? '¿Entra?' : 'Contesta quien la ha pensado.'}
                </p>
                {juzga && (
                  <span className="ml-auto flex gap-2">
                    <button className="boton border-acierto bg-acierto/20" onClick={() => a({ t: 'responder', n: pendiente.n, respuesta: 'si' })}>Sí, entra</button>
                    <button className="boton border-fallo bg-fallo/20" onClick={() => a({ t: 'responder', n: pendiente.n, respuesta: 'no' })}>No entra</button>
                  </span>
                )}
              </div>
            ) : intento ? (
              <div className="flex flex-wrap items-center gap-4 rounded-lg border border-oro/50 p-4" role="status">
                <p className="text-lg">
                  {intento.quien} cree que es <strong>«{intento.texto}»</strong>
                </p>
                {juzga && (
                  <span className="ml-auto flex gap-2">
                    <button className="boton border-acierto bg-acierto/20" onClick={() => a({ t: 'juzgar', n: intento.n, bien: true })}>¡Es esa!</button>
                    <button className="boton border-fallo bg-fallo/20" onClick={() => a({ t: 'juzgar', n: intento.n, bien: false })}>No es</button>
                  </span>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="block space-y-1">
                    <span className="etiqueta">Apuntar un personaje dicho en voz alta</span>
                    <input
                      className="campo"
                      type="search"
                      autoComplete="off"
                      placeholder="Escribe el nombre"
                      value={q}
                      onChange={(x) => setQ(x.target.value)}
                      onKeyDown={(x) => x.key === 'Enter' && encontrados[0] && decir({ id: encontrados[0].id })}
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {encontrados.map((x) => (
                      <button key={x.id} className="boton min-h-8 text-sm" onClick={() => decir({ id: x.id })}>
                        {x.nombre} <span className="font-normal text-niebla">{x.anime}</span>
                      </button>
                    ))}
                    {q.trim() && e.tipo === 'libre' && (
                      <button className="boton min-h-8 text-sm" onClick={() => decir({ nombre: q.trim() })}>
                        Apuntar «{q.trim()}»
                      </button>
                    )}
                    {q.trim().length > 1 && !encontrados.length && e.tipo === 'lista' && <span className="text-sm text-niebla">No está en la lista, o ya se ha dicho.</span>}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="etiqueta">Si alguien la acierta en voz alta</span>
                  <div className="flex flex-wrap gap-1.5">
                    {e.adivinan.map((j) => (
                      <button key={j.id} className="boton min-h-8 text-sm" onClick={() => confirm(`¿La ha acertado ${j.nombre}?`) && a({ t: 'acertado', quien: j.id })}>
                        {j.nombre}
                      </button>
                    ))}
                    <button className="boton min-h-8 text-sm" onClick={() => confirm('¿La han acertado? Se enseña la temática.') && a({ t: 'acertado', quien: null })}>
                      {e.adivinan.length ? 'Otra persona' : '¡Acertada!'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {e.dichos.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(['si', 'no'] as const).map((r) => {
              const l = [...e.dichos].reverse().filter((x) => x.respuesta === r || (r === 'no' && x.respuesta === 'duda'))
              return (
                <section key={r} className="space-y-1.5">
                  <h3 className={`font-display text-lg font-bold ${r === 'si' ? 'text-acierto' : 'text-fallo'}`}>{r === 'si' ? `Entran (${l.length})` : `No entran (${l.length})`}</h3>
                  <ul className="space-y-1">
                    {l.map((x) => (
                      <li key={x.n} className="flex items-center gap-2 rounded-lg bg-white/4 p-1.5">
                        <Imagen key={x.personaje.imagen} src={x.personaje.imagen} alt={x.personaje.nombre} className="size-9 shrink-0 rounded object-top text-base" />
                        <span className="min-w-0 flex-1 truncate">
                          {x.personaje.nombre}
                          {x.respuesta === 'duda' && <span className="ml-1.5 text-xs text-oro">sin ese dato</span>}
                        </span>
                        {e.fase === 'jugando' && juzga && (
                          <button className="text-sm text-niebla underline" onClick={() => a({ t: 'responder', n: x.n, respuesta: r === 'si' ? 'no' : 'si' })} title="La app se ha equivocado">
                            {r === 'si' ? 'No entra' : 'Sí entra'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}

        {e.clasificacion.length > 0 && (
          <p className="text-sm">
            <span className="etiqueta">Puntos: </span>
            {e.clasificacion.map((p) => `${p.nombre} ${p.puntos}`).join(' · ')}
            <button className="ml-3 text-niebla underline" onClick={() => confirm('¿Poner los puntos a cero?') && a({ t: 'borrarPuntos' })}>
              Poner a cero
            </button>
          </p>
        )}
        <p className="text-sm text-niebla">Por turnos, cada uno dice un personaje y ve si entra en la torre. En su turno también puede probar a adivinar la temática; si falla, pasa al siguiente.</p>
      </section>
      <Sala v={v} enviar={enviar} />
    </div>
  )
}
