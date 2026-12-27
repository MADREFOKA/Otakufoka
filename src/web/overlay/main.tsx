import '../comun/estilos.css'
import './overlay.css'
import { StrictMode, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { VistaTorresPublica } from '../../shared/juegos/torres'
import { OverlayTorres } from './Torres'
import { OverlayAdivina, OverlayImpostor } from './Sala'
import type { VistaImpostorPublica } from '../../shared/juegos/impostor'
import type { VistaAdivinaPublica } from '../../shared/juegos/adivina'
import { useConexion } from '../comun/conexion'
import type { VistaPublica } from '../../shared/protocolo'
import { Caja, EDITAR, ProveedorDiseno, variablesTema } from './diseno'

/** Lienzo fijo de 1920×1080 escalado a la ventana: se ve igual en OBS y en la vista previa. */
function Lienzo({ vista, children }: { vista: VistaPublica; children: ReactNode }) {
  const [escala, setEscala] = useState(1)
  useEffect(() => {
    const medir = () => setEscala(Math.min(innerWidth / 1920, innerHeight / 1080))
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [])
  const t = vista.diseno.tema
  return (
    <div
      className={`ov fixed left-0 top-0 origin-top-left ${t.cristal ? 'ov-cristal' : ''} ${EDITAR ? 'ov-editar' : ''}`}
      style={{ width: 1920, height: 1080, transform: `scale(${escala})`, ...variablesTema(t) }}
    >
      <ProveedorDiseno cajas={vista.diseno.cajas} escala={escala}>
        {children}
      </ProveedorDiseno>
    </div>
  )
}

/** En el editor: el diseño llega del panel (puede ser de un juego que no está en marcha). */
function useDisenoEditor() {
  const [d, setD] = useState<VistaPublica['diseno'] | null>(null)
  useEffect(() => {
    if (!EDITAR) return
    const oir = (ev: MessageEvent) => {
      if (ev.origin !== location.origin) return
      const m = ev.data as { t: string; juego: string } & VistaPublica['diseno']
      if (m?.t === 'otk-diseno' && m.juego === EDITAR) setD({ tema: m.tema, cajas: m.cajas })
    }
    addEventListener('message', oir)
    return () => removeEventListener('message', oir)
  }, [])
  return d
}

function Overlay() {
  const { vista: v0, estado } = useConexion('publica')
  const editor = useDisenoEditor()
  // En OBS no se enseña nada si se corta: mejor vacío que un aviso encima del directo.
  if (!v0 || estado !== 'conectado') return null
  let vista = v0 as VistaPublica
  if (EDITAR) {
    if (!editor) return null
    vista = { ...vista, diseno: editor }
    // Juego que no está en marcha: solo los huecos para colocarlos.
    if (vista.juego !== EDITAR)
      return (
        <Lienzo vista={vista}>
          {Object.keys(editor.cajas).map((id) => (
            <Caja key={id} id={id} />
          ))}
        </Lienzo>
      )
  }
  return (
    <Lienzo vista={vista}>
      {vista.juego === 'impostor' && vista.publica ? <OverlayImpostor v={vista.publica as VistaImpostorPublica} /> : null}
      {vista.juego === 'torres' && vista.publica ? <OverlayTorres v={vista.publica as VistaTorresPublica} /> : null}
      {vista.juego === 'adivina' && vista.publica ? <OverlayAdivina v={vista.publica as VistaAdivinaPublica} /> : null}
    </Lienzo>
  )
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Overlay />
  </StrictMode>,
)
