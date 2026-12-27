/** Las torres, en el móvil: pensar la temática y contestar, o decir personajes y adivinarla. */
import { useEffect, useState } from 'react'
import type { Dicho, VistaTorresJugador } from '../../shared/juegos/torres'
import { ElegirEtiqueta, PensarTematica } from '../comun/ElegirTematica'
import { Foto } from './Cartas'

type Jugar = (a: unknown) => void

const Mini = ({ d }: { d: Dicho }) => (
  <li className="flex items-center gap-2 rounded-md bg-white/5 p-1.5 text-left">
    <span className="w-9 shrink-0"><Foto p={d.personaje} pequena /></span>
    <span className="min-w-0 truncate text-sm font-semibold">{d.personaje.nombre}</span>
  </li>
)

function Columnas({ v }: { v: VistaTorresJugador }) {
  const de = (r: Dicho['respuesta']) => [...v.dichos].reverse().filter((d) => d.respuesta === r)
  const dudas = de('duda')
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <section>
          <h3 className="mb-1.5 font-display text-lg font-bold text-acierto">Entran ({de('si').length})</h3>
          <ul className="space-y-1">{de('si').map((d) => <Mini key={d.n} d={d} />)}</ul>
        </section>
        <section>
          <h3 className="mb-1.5 font-display text-lg font-bold text-fallo">No entran ({de('no').length})</h3>
          <ul className="space-y-1">{de('no').map((d) => <Mini key={d.n} d={d} />)}</ul>
        </section>
      </div>
      {dudas.length > 0 && <p className="text-left text-sm text-niebla">No se sabe: {dudas.map((d) => d.personaje.nombre).join(', ')}</p>}
    </div>
  )
}

function Decir({ v, jugar }: { v: VistaTorresJugador; jugar: Jugar }) {
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => jugar({ t: 'buscar', q }), 250)
    return () => clearTimeout(t)
  }, [q, jugar])
  const decir = (x: { id?: string; nombre?: string }) => {
    jugar({ t: 'decir', ...x })
    setQ('')
  }
  const alDia = v.busca === q
  return (
    <div className="space-y-2">
      <input className="campo text-lg" type="search" autoComplete="off" placeholder="Di un personaje…" aria-label="Personaje" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length > 1 && (
        <ul className="space-y-1.5">
          {alDia && v.encontrados.map((x) => (
            <li key={x.id}>
              <button className="boton w-full flex-col items-start gap-0 py-2" onClick={() => decir({ id: x.id })}>
                {x.nombre}
                <span className="text-xs font-normal text-niebla">{x.anime}</span>
              </button>
            </li>
          ))}
          {v.tipo === 'libre' && (
            <li>
              <button className="boton w-full py-2" onClick={() => decir({ nombre: q.trim() })}>
                Decir «{q.trim()}»
              </button>
            </li>
          )}
          {alDia && !v.encontrados.length && v.tipo === 'lista' && <li className="text-sm text-niebla">Ese no está en la lista, o ya se ha dicho.</li>}
        </ul>
      )}
    </div>
  )
}

function Adivinar({ v, jugar, alVolver }: { v: VistaTorresJugador; jugar: Jugar; alVolver: () => void }) {
  const [texto, setTexto] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const lista = v.partes > 1 ? [a, b] : [a]
  const listo = v.tipo === 'libre' ? !!texto.trim() : lista.every(Boolean)
  return (
    <form
      className="panel space-y-3 p-4 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        if (!listo) return
        jugar(v.tipo === 'libre' ? { t: 'adivinar', texto } : { t: 'adivinar', etiquetas: lista })
        alVolver()
      }}
    >
      <p className="font-display text-xl font-bold">¿Cuál es la temática?</p>
      {v.tipo === 'libre' ? (
        <input className="campo text-lg" maxLength={80} aria-label="Temática" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
      ) : (
        <>
          {v.partes > 1 && <p className="text-sm text-niebla">Tiene dos partes: tienes que acertar las dos.</p>}
          <ElegirEtiqueta etiqueta="Temática" valor={a} onCambio={setA} animes={v.animes} />
          {v.partes > 1 && <ElegirEtiqueta etiqueta="Segunda parte" valor={b} onCambio={setB} animes={v.animes} />}
        </>
      )}
      <p className="text-sm text-niebla">Si fallas, pierdes el turno.</p>
      <div className="flex gap-2">
        <button type="button" className="boton" onClick={alVolver}>
          Volver
        </button>
        <button className="boton boton-principal flex-1" disabled={!listo}>
          Es esta
        </button>
      </div>
    </form>
  )
}

/** Quien la ha pensado: contesta sí o no, y juzga los intentos. */
function Contestar({ v, jugar }: { v: VistaTorresJugador; jugar: Jugar }) {
  const d = v.dichos.find((x) => x.respuesta === null)
  const i = v.intentos.find((x) => x.bien === null)
  const botones = (si: () => void, no: () => void, a: string, b: string) => (
    <div className="grid grid-cols-2 gap-3">
      <button className="boton min-h-16 border-acierto bg-acierto/20 text-xl" onClick={si}>{a}</button>
      <button className="boton min-h-16 border-fallo bg-fallo/20 text-xl" onClick={no}>{b}</button>
    </div>
  )
  return (
    <div className="panel space-y-3 p-4">
      <p className="text-sm text-niebla">
        Tu temática: <strong className="text-oro">{v.tematica}</strong>
      </p>
      {d ? (
        <>
          <p className="text-lg">{d.quien ? `${d.quien} dice` : 'Dicen'}</p>
          <div className="mx-auto w-28"><Foto p={d.personaje} /></div>
          <p className="font-display text-3xl font-bold">{d.personaje.nombre}</p>
          {botones(() => jugar({ t: 'responder', n: d.n, si: true }), () => jugar({ t: 'responder', n: d.n, si: false }), 'Sí, entra', 'No entra')}
        </>
      ) : i ? (
        <>
          <p className="text-lg">{i.quien} cree que es</p>
          <p className="font-display text-3xl font-bold">«{i.texto}»</p>
          {botones(() => jugar({ t: 'juzgar', n: i.n, si: true }), () => jugar({ t: 'juzgar', n: i.n, si: false }), '¡Es esa!', 'No es')}
        </>
      ) : (
        <p className="text-niebla">{v.turno ? `Le toca a ${v.turno}.` : 'Esperando a que digan un personaje…'}</p>
      )}
    </div>
  )
}

export function Torres({ v, jugar }: { v: VistaTorresJugador; jugar: Jugar }) {
  const [adivinando, setAdivinando] = useState(false)
  if (v.fase === 'lobby' || !v.enPartida)
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">Las torres</p>
        <p className="text-niebla">{v.fase === 'lobby' ? 'Esperando a que empiece la partida…' : 'Esta partida ya ha empezado. Entras en la siguiente.'}</p>
      </div>
    )
  if (v.fase === 'pensando')
    return v.pienso ? (
      <div className="panel w-full max-w-sm space-y-3 p-4">
        <p className="font-display text-2xl font-bold">Piensa una temática</p>
        <PensarTematica animes={v.animes} onLista={(tematica) => jugar({ t: 'tematica', tematica })} />
      </div>
    ) : (
      <p className="text-lg text-niebla">{v.quienPiensa} está pensando la temática…</p>
    )
  const ultimo = v.intentos.at(-1)
  return (
    <div className="w-full max-w-md space-y-4 self-start">
      {v.fase === 'fin' ? (
        <div className="panel space-y-2 p-4">
          <p className="etiqueta">La temática era</p>
          <p className="font-display text-3xl font-bold text-oro">{v.tematica}</p>
          <p className="text-lg">{v.ganador ? `La ha adivinado ${v.ganador}` : 'Nadie se ha llevado el punto'}</p>
          {v.otros.length > 0 && <p className="text-sm text-niebla">También entraban: {v.otros.join(', ')}.</p>}
          {v.puntos.length > 0 && <p className="text-sm">{v.puntos.map((p) => `${p.nombre} ${p.puntos}`).join(' · ')}</p>}
        </div>
      ) : v.pienso ? (
        <Contestar v={v} jugar={jugar} />
      ) : v.meToca && !v.esperando ? (
        adivinando ? (
          <Adivinar v={v} jugar={jugar} alVolver={() => setAdivinando(false)} />
        ) : (
          <div className="panel space-y-3 p-4">
            <p className="font-display text-2xl font-bold text-oro">Te toca</p>
            <Decir v={v} jugar={jugar} />
            <button className="boton boton-principal w-full" onClick={() => setAdivinando(true)}>
              ¡Ya sé la temática!
            </button>
          </div>
        )
      ) : (
        <p className="text-lg text-niebla">
          {v.esperando ? `${v.quienPiensa === 'La app' ? 'El presentador' : v.quienPiensa} está contestando…` : v.turno ? <>Le toca a <strong className="text-papel">{v.turno}</strong></> : ''}
        </p>
      )}
      {ultimo?.bien === false && v.fase === 'jugando' && (
        <p className="text-sm text-niebla">
          {ultimo.quien} ha dicho «{ultimo.texto}» y no es{ultimo.partes ? ', pero ha acertado una de las dos partes' : ''}.
        </p>
      )}
      <Columnas v={v} />
    </div>
  )
}
