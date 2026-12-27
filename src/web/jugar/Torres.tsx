/** Las torres, en el móvil: pensar la temática del rival, contestarle, decir personajes y adivinar la tuya. */
import { useEffect, useState } from 'react'
import type { Dicho, VistaTorre, VistaTorresJugador } from '../../shared/juegos/torres'
import { ElegirEtiqueta, PensarTematica } from '../comun/ElegirTematica'
import { Foto } from './Cartas'

type Jugar = (a: unknown) => void

const Mini = ({ d }: { d: Dicho }) => (
  <li className="flex items-center gap-2 rounded-md bg-white/5 p-1.5 text-left">
    <span className="w-9 shrink-0"><Foto p={d.personaje} pequena /></span>
    <span className="min-w-0 truncate text-sm font-semibold">{d.personaje.nombre}</span>
  </li>
)

function Torre({ t, titulo, activa }: { t: VistaTorre; titulo: string; activa: boolean }) {
  const de = (r: Dicho['respuesta']) => [...t.dichos].reverse().filter((d) => d.respuesta === r)
  const dudas = de('duda')
  return (
    <section className={`panel space-y-2 p-3 text-left ${activa ? 'ring-1 ring-oro' : ''}`}>
      <div className="flex items-baseline gap-2">
        <h3 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{titulo}</h3>
        <span className="font-display text-2xl font-bold text-oro">{t.puntos}</span>
      </div>
      {t.tematica && <p className="text-sm">Temática: <strong className="text-oro">{t.tematica}</strong></p>}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-sm font-semibold text-acierto">Entran ({de('si').length})</p>
          <ul className="space-y-1">{de('si').map((d) => <Mini key={d.n} d={d} />)}</ul>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold text-fallo">No entran ({de('no').length})</p>
          <ul className="space-y-1">{de('no').map((d) => <Mini key={d.n} d={d} />)}</ul>
        </div>
      </div>
      {dudas.length > 0 && <p className="text-sm text-niebla">No se sabe: {dudas.map((d) => d.personaje.nombre).join(', ')}</p>}
      {t.otros.length > 0 && <p className="text-sm text-niebla">También entraban: {t.otros.join(', ')}.</p>}
    </section>
  )
}

function Decir({ v, mia, jugar }: { v: VistaTorresJugador; mia: VistaTorre; jugar: Jugar }) {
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
          {mia.tipo === 'libre' && (
            <li>
              <button className="boton w-full py-2" onClick={() => decir({ nombre: q.trim() })}>
                Decir «{q.trim()}»
              </button>
            </li>
          )}
          {alDia && !v.encontrados.length && mia.tipo === 'lista' && <li className="text-sm text-niebla">Ese no está en la lista, o ya se ha dicho.</li>}
        </ul>
      )}
    </div>
  )
}

function Adivinar({ v, mia, jugar, alVolver }: { v: VistaTorresJugador; mia: VistaTorre; jugar: Jugar; alVolver: () => void }) {
  const [texto, setTexto] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const lista = mia.partes > 1 ? [a, b] : [a]
  const listo = mia.tipo === 'libre' ? !!texto.trim() : lista.every(Boolean)
  return (
    <form
      className="panel space-y-3 p-4 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        if (!listo) return
        jugar(mia.tipo === 'libre' ? { t: 'adivinar', texto } : { t: 'adivinar', etiquetas: lista })
        alVolver()
      }}
    >
      <p className="font-display text-xl font-bold">¿Cuál es la temática de vuestra torre?</p>
      {mia.tipo === 'libre' ? (
        <input className="campo text-lg" maxLength={80} aria-label="Temática" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
      ) : (
        <>
          {mia.partes > 1 && <p className="text-sm text-niebla">Tiene dos partes: tienes que acertar las dos.</p>}
          <ElegirEtiqueta etiqueta="Temática" valor={a} onCambio={setA} animes={v.animes} />
          {mia.partes > 1 && <ElegirEtiqueta etiqueta="Segunda parte" valor={b} onCambio={setB} animes={v.animes} />}
        </>
      )}
      <p className="text-sm text-niebla">Si acertáis, punto. Si falláis, perdéis el turno.</p>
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

/** Quien ha pensado la temática del rival: contesta sí o no, y juzga si la acierta. */
function Contestar({ t, jugar }: { t: VistaTorre; jugar: Jugar }) {
  const d = t.dichos.find((x) => x.respuesta === null)
  const i = t.intento?.bien === null ? t.intento : null
  const botones = (si: () => void, no: () => void, a: string, b: string) => (
    <div className="grid grid-cols-2 gap-3">
      <button className="boton min-h-16 border-acierto bg-acierto/20 text-xl" onClick={si}>{a}</button>
      <button className="boton min-h-16 border-fallo bg-fallo/20 text-xl" onClick={no}>{b}</button>
    </div>
  )
  return (
    <div className="panel space-y-3 p-4 ring-1 ring-oro">
      <p className="text-sm text-niebla">
        Su temática es <strong className="text-oro">{t.tematica}</strong>
      </p>
      {d ? (
        <>
          <p className="text-lg">{t.equipo} dice</p>
          <div className="mx-auto w-28"><Foto p={d.personaje} /></div>
          <p className="font-display text-3xl font-bold">{d.personaje.nombre}</p>
          {botones(() => jugar({ t: 'responder', n: d.n, si: true }), () => jugar({ t: 'responder', n: d.n, si: false }), 'Sí, entra', 'No entra')}
        </>
      ) : i ? (
        <>
          <p className="text-lg">{t.equipo} cree que es</p>
          <p className="font-display text-3xl font-bold">«{i.texto}»</p>
          {botones(() => jugar({ t: 'juzgar', n: i.n, si: true }), () => jugar({ t: 'juzgar', n: i.n, si: false }), '¡Es esa!', 'No es')}
        </>
      ) : null}
    </div>
  )
}

export function Torres({ v, jugar }: { v: VistaTorresJugador; jugar: Jugar }) {
  const [adivinando, setAdivinando] = useState(false)
  if (v.equipo === null)
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">Las torres</p>
        <p className="text-niebla">Esta ronda ya ha empezado. Entras en la siguiente.</p>
      </div>
    )
  const mia = v.torres[v.equipo]
  const otra = v.torres[v.equipo === 0 ? 1 : 0]
  if (v.fase === 'lobby')
    return (
      <div className="space-y-2">
        <p className="font-display text-2xl font-bold">Las torres</p>
        <p className="text-lg">
          Vas con <strong className="text-oro">{mia.equipo}</strong>
          {otra.jugadores.length > 0 && <> contra {otra.equipo}</>}
        </p>
        {mia.jugadores.length > 1 && <p className="text-sm text-niebla">{mia.jugadores.join(', ')}</p>}
        <p className="text-niebla">Esperando a que empiece la partida…</p>
      </div>
    )
  if (v.fase === 'pensando')
    return v.tocaPensar ? (
      <div className="panel w-full max-w-sm space-y-3 p-4">
        <p className="font-display text-2xl font-bold">Piensa la temática de {otra.equipo}</p>
        <p className="text-sm text-niebla">La tendrán que adivinar diciendo personajes.{mia.jugadores.length > 1 && ' Basta con que la ponga uno de tu equipo.'}</p>
        <PensarTematica animes={v.animes} onLista={(tematica) => jugar({ t: 'tematica', tematica })} />
      </div>
    ) : (
      <p className="text-lg text-niebla">{otra.equipo} está pensando la vuestra…</p>
    )
  const contestar = v.fase === 'jugando' && otra.esperando && otra.tematica
  return (
    <div className="w-full max-w-md space-y-4 self-start">
      {v.fase === 'fin' ? (
        <div className="panel space-y-1 p-4">
          <p className={`font-display text-3xl font-bold ${v.ganador === v.equipo ? 'text-acierto' : 'text-papel'}`}>
            {v.campeon !== null ? (v.campeon === v.equipo ? '¡Habéis ganado!' : `Gana ${otra.equipo}`) : v.ganador === null ? 'Nadie acierta' : v.ganador === v.equipo ? '¡Punto para vosotros!' : `Punto para ${otra.equipo}`}
          </p>
          <p className="text-niebla">{v.campeon === null && v.meta > 0 ? `Se juega a ${v.meta} puntos.` : 'Fin de la partida.'}</p>
        </div>
      ) : contestar ? (
        <Contestar t={otra} jugar={jugar} />
      ) : v.meToca && !mia.esperando ? (
        adivinando ? (
          <Adivinar v={v} mia={mia} jugar={jugar} alVolver={() => setAdivinando(false)} />
        ) : (
          <div className="panel space-y-3 p-4">
            <p className="font-display text-2xl font-bold text-oro">{mia.jugadores.length > 1 ? 'Os toca' : 'Te toca'}</p>
            <Decir v={v} mia={mia} jugar={jugar} />
            <button className="boton boton-principal w-full" onClick={() => setAdivinando(true)}>
              ¡Ya sé la temática!
            </button>
          </div>
        )
      ) : (
        <p className="text-lg text-niebla">{v.meToca ? `${otra.equipo} está contestando…` : <>Le toca a <strong className="text-papel">{otra.equipo}</strong></>}</p>
      )}
      {mia.intento?.bien === false && v.fase === 'jugando' && (
        <p className="text-sm text-niebla">
          Dijisteis «{mia.intento.texto}» y no es{mia.intento.partes ? ', pero habéis acertado una de las dos partes' : ''}.
        </p>
      )}
      <Torre t={mia} titulo="Tu torre" activa={v.fase === 'jugando' && v.meToca} />
      <Torre t={otra} titulo={`La de ${otra.equipo}`} activa={v.fase === 'jugando' && !v.meToca} />
    </div>
  )
}
