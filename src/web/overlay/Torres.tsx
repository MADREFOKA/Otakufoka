/** Las torres en OBS: una a cada lado, con los que entran apilados y los que no en una lista aparte. */
import type { Equipo, VistaTorre, VistaTorresPublica } from '../../shared/juegos/torres'
import { Imagen } from '../comun/Imagen'
import { Caja } from './diseno'

const ALTO = 7
const COLOR = { si: 'var(--c-acierto)', no: 'var(--c-fallo)', duda: 'var(--c-suave)' }

function Torre({ t, activa }: { t: VistaTorre; activa: boolean }) {
  const l = t.dichos.filter((d) => d.respuesta === 'si')
  return (
    <div className="flex flex-col gap-1.5">
      {l.length > ALTO && <p className="ov-panel ov-titulo py-1.5 text-center text-[24px]">y {l.length - ALTO} más debajo</p>}
      {l.slice(-ALTO).reverse().map((d) => (
        <div key={d.n} className="ov-panel ov-cae flex items-center gap-3 overflow-hidden" style={{ borderColor: 'var(--c-acierto)' }}>
          <Imagen src={d.personaje.imagen} alt={d.personaje.nombre} className="size-[84px] shrink-0 object-top text-4xl" />
          <span className="ov-titulo min-w-0 truncate pr-3 text-[28px]">{d.personaje.nombre}</span>
        </div>
      ))}
      <div className="ov-panel px-4 py-3" style={activa ? { borderColor: 'var(--c-acento)', boxShadow: '0 0 0 2px var(--c-acento), var(--ov-sombra)' } : undefined}>
        <div className="flex items-center gap-3">
          <span className={`ov-titulo min-w-0 flex-1 truncate text-[36px] ${activa ? 'ov-acento' : ''}`}>{t.equipo}</span>
          <span className="ov-titulo text-[48px]">{t.puntos}</span>
        </div>
        {t.tematica ? <p className="ov-acento text-[20px] font-semibold leading-tight">{t.tematica}</p> : t.partes > 1 ? <p className="ov-suave text-[18px] font-semibold">Su temática tiene dos partes</p> : null}
      </div>
    </div>
  )
}

function Fuera({ t }: { t: VistaTorre }) {
  const l = t.dichos.filter((d) => d.respuesta === 'no')
  return (
    <div className="ov-panel ov-entra space-y-1 px-4 py-3">
      <p className="ov-titulo text-[24px]" style={{ color: 'var(--c-fallo)' }}>No entran: {l.length}</p>
      <p className="text-[19px] font-semibold leading-snug">{l.slice(-10).map((d) => d.personaje.nombre).join(' · ')}</p>
    </div>
  )
}

export function OverlayTorres({ v }: { v: VistaTorresPublica }) {
  if (v.fase === 'lobby') return null
  const jugando = v.fase === 'jugando'
  const t = v.torres[v.turno]
  // El último personaje: el pendiente del turno o, si no, el que acaba de decir el otro equipo.
  const de: Equipo = t.dichos.at(-1)?.respuesta === null ? v.turno : v.turno === 0 ? 1 : 0
  const ultimo = v.torres[de].dichos.at(-1)
  const falta = v.torres.filter((x) => !x.lista)
  return (
    <>
      <Caja id="estado">
        <div className="ov-panel ov-entra px-8 py-4 text-center">
          <p className="ov-titulo text-[40px]">
            {v.fase === 'pensando' ? (
              falta.length === 2 ? 'Pensando las temáticas…' : <>Falta la temática para <span className="ov-acento">{falta[0]?.equipo}</span></>
            ) : v.fase === 'fin' ? (
              v.campeon !== null ? 'Fin de la partida' : 'Fin de la ronda'
            ) : t.intento?.bien === null ? (
              <><span className="ov-acento">{t.equipo}</span>: «{t.intento.texto}»</>
            ) : (
              <>Le toca a <span className="ov-acento">{t.equipo}</span></>
            )}
          </p>
        </div>
      </Caja>
      {([0, 1] as const).map((q) => (
        <Caja key={`t${q}`} id={`torre${q + 1}`}>
          <Torre t={v.torres[q]} activa={jugando && v.turno === q} />
        </Caja>
      ))}
      {([0, 1] as const).map((q) => (
        <Caja key={`f${q}`} id={`fuera${q + 1}`}>
          {v.torres[q].dichos.some((d) => d.respuesta === 'no') ? <Fuera t={v.torres[q]} /> : null}
        </Caja>
      ))}
      <Caja id="ultimo">
        {jugando && ultimo ? (
          <div key={`${de}-${ultimo.n}`} className="ov-panel ov-entra flex items-center gap-4 overflow-hidden" style={ultimo.respuesta ? { borderColor: COLOR[ultimo.respuesta] } : undefined}>
            <Imagen src={ultimo.personaje.imagen} alt={ultimo.personaje.nombre} className="h-[170px] w-[125px] shrink-0 object-top text-7xl" />
            <div className="min-w-0 py-3 pr-4">
              <p className="ov-suave truncate text-[20px] font-semibold">{v.torres[de].equipo} dice</p>
              <p className="ov-titulo text-[36px]">{ultimo.personaje.nombre}</p>
              <p className="ov-titulo mt-1 text-[34px]" style={ultimo.respuesta ? { color: COLOR[ultimo.respuesta] } : undefined}>
                {{ si: 'Sí, entra', no: 'No entra', duda: 'No se sabe', '': '¿Entra?' }[ultimo.respuesta ?? '']}
              </p>
            </div>
          </div>
        ) : null}
      </Caja>
      <Caja id="final">
        {v.fase === 'fin' ? (
          <div className="ov-panel ov-entra space-y-5 px-10 py-8 text-center">
            <p className="ov-titulo text-[56px]" style={{ color: v.ganador !== null ? 'var(--c-acierto)' : undefined }}>
              {v.campeon !== null ? `¡Gana ${v.torres[v.campeon].equipo}!` : v.ganador !== null ? `¡Punto para ${v.torres[v.ganador].equipo}!` : 'Nadie acierta'}
            </p>
            <p className="ov-titulo text-[72px] leading-none">{v.torres[0].puntos} – {v.torres[1].puntos}</p>
            <div className="grid grid-cols-2 gap-6">
              {v.torres.map((x, i) => (
                <div key={i} className="space-y-1">
                  <p className="ov-suave truncate text-[20px] font-semibold">La torre de {x.equipo} era</p>
                  <p className="ov-titulo ov-acento text-[34px]">{x.tematica}</p>
                  {x.otros.length > 0 && <p className="ov-suave text-[17px] font-semibold">También: {x.otros.join(', ')}</p>}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Caja>
    </>
  )
}
