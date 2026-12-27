/** Las torres en OBS: los que entran se apilan; los que no, en una lista aparte. */
import type { Dicho, VistaTorresPublica } from '../../shared/juegos/torres'
import { Imagen } from '../comun/Imagen'
import { Caja } from './diseno'

const ALTO = 8
const COLOR = { si: 'var(--c-acierto)', no: 'var(--c-fallo)', duda: 'var(--c-suave)' }

export function OverlayTorres({ v }: { v: VistaTorresPublica }) {
  if (v.fase === 'lobby') return null
  const de = (r: Dicho['respuesta']) => v.dichos.filter((d) => d.respuesta === r)
  const torre = de('si')
  const fuera = de('no')
  const ultimo = v.dichos.at(-1)
  const intento = v.intento
  return (
    <>
      <Caja id="estado">
        <div className="ov-panel ov-entra px-8 py-4 text-center">
          <p className="ov-titulo text-[42px]">
            {v.fase === 'pensando' ? (
              <><span className="ov-acento">{v.quienPiensa}</span> está pensando una temática…</>
            ) : v.fase === 'fin' ? (
              'Fin de la partida'
            ) : intento && intento.bien === null ? (
              <><span className="ov-acento">{intento.quien}</span>: «{intento.texto}»</>
            ) : v.turno ? (
              <>¿Cuál es la temática? Le toca a <span className="ov-acento">{v.turno}</span></>
            ) : (
              '¿Cuál es la temática?'
            )}
          </p>
          {v.fase === 'jugando' && (v.tematica || v.doble) && (
            <p className="mt-1 text-[24px] font-semibold">
              {v.tematica ? <>Es: <span className="ov-acento">{v.tematica}</span></> : <span className="ov-suave">Tiene dos partes</span>}
            </p>
          )}
        </div>
      </Caja>
      <Caja id="torre">
        {torre.length ? (
          <div className="flex flex-col gap-1.5">
            {torre.length > ALTO && <p className="ov-panel ov-titulo py-1.5 text-center text-[24px]">y {torre.length - ALTO} más debajo</p>}
            {torre.slice(-ALTO).reverse().map((d) => (
              <div key={d.n} className="ov-panel ov-cae flex items-center gap-3 overflow-hidden" style={{ borderColor: 'var(--c-acierto)' }}>
                <Imagen src={d.personaje.imagen} alt={d.personaje.nombre} className="size-[84px] shrink-0 object-top text-4xl" />
                <span className="ov-titulo min-w-0 truncate pr-3 text-[30px]">{d.personaje.nombre}</span>
              </div>
            ))}
            <p className="ov-titulo py-1.5 text-center text-[28px]" style={{ background: 'var(--c-acierto)', color: 'var(--c-panel-solido)', borderRadius: 'var(--c-radio)' }}>
              Entran: {torre.length}
            </p>
          </div>
        ) : null}
      </Caja>
      <Caja id="fuera">
        {fuera.length ? (
          <div className="ov-panel ov-entra space-y-1.5 px-5 py-4">
            <p className="ov-titulo text-[28px]" style={{ color: 'var(--c-fallo)' }}>No entran: {fuera.length}</p>
            <p className="text-[21px] font-semibold leading-snug">{fuera.slice(-14).map((d) => d.personaje.nombre).join(' · ')}</p>
          </div>
        ) : null}
      </Caja>
      <Caja id="ultimo">
        {v.fase === 'jugando' && ultimo ? (
          <div key={ultimo.n} className="ov-panel ov-entra flex items-center gap-5 overflow-hidden" style={ultimo.respuesta ? { borderColor: COLOR[ultimo.respuesta] } : undefined}>
            <Imagen src={ultimo.personaje.imagen} alt={ultimo.personaje.nombre} className="h-[180px] w-[140px] shrink-0 object-top text-7xl" />
            <div className="min-w-0 py-3 pr-5">
              {ultimo.quien && <p className="ov-suave text-[22px] font-semibold">{ultimo.quien} dice</p>}
              <p className="ov-titulo text-[44px]">{ultimo.personaje.nombre}</p>
              <p className="ov-titulo text-[38px]" style={ultimo.respuesta ? { color: COLOR[ultimo.respuesta] } : undefined}>
                {{ si: 'Sí, entra', no: 'No entra', duda: 'No se sabe', '': '¿Entra?' }[ultimo.respuesta ?? '']}
              </p>
            </div>
          </div>
        ) : null}
      </Caja>
      <Caja id="final">
        {v.fase === 'fin' ? (
          <div className="ov-panel ov-entra space-y-4 px-10 py-8 text-center">
            <p className="ov-etiqueta">La temática era</p>
            <p className="ov-titulo ov-acento text-[60px]">{v.tematica}</p>
            {v.ganador && <p className="ov-titulo text-[44px]" style={{ color: 'var(--c-acierto)' }}>¡La adivina {v.ganador}!</p>}
            {v.otros.length > 0 && <p className="ov-suave text-[22px] font-semibold">También entraban: {v.otros.join(', ')}</p>}
            {v.puntos.length > 0 && <p className="text-[26px] font-bold">{v.puntos.map((p) => `${p.nombre} ${p.puntos}`).join('  ·  ')}</p>}
          </div>
        ) : null}
      </Caja>
    </>
  )
}
