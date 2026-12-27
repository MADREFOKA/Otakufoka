/**
 * Perfil del streamer, asistente de la primera vez y tutorial del panel.
 * El asistente sale solo la primera vez en el panel del PC; el tutorial, al acabar el asistente si se quiere.
 * Los dos se pueden volver a abrir desde Inicio → App.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COLORES_PERFIL, enlaceLogo, type Perfil } from '../../shared/perfil'
import type { VistaControl } from '../../shared/protocolo'
import type { Enviar } from './main'
import { BotonSubir } from './Medios'
import { Tapado } from './Tapado'

export const logoPerfil = (p: Perfil) => enlaceLogo(p.logo) || 'logo.png'

/** Campos del perfil (se usan en Inicio y en el asistente). */
function CamposPerfil({ v, enviar, compacto = false }: { v: VistaControl; enviar: Enviar; compacto?: boolean }) {
  const p = v.perfil
  const [nombre, setNombre] = useState(p.nombre)
  const [twitch, setTwitch] = useState(p.twitch)
  const [kick, setKick] = useState(p.kick)
  const [error, setError] = useState('')
  useEffect(() => setNombre(p.nombre), [p.nombre])
  useEffect(() => setTwitch(p.twitch), [p.twitch])
  useEffect(() => setKick(p.kick), [p.kick])
  const poner = (x: Partial<Perfil>, colorObs = false) => enviar(null, { t: 'perfil', perfil: x, colorObs })
  const guardarAlSalir = (campo: keyof Perfil, valor: string) => ({
    onBlur: () => valor !== p[campo] && poner({ [campo]: valor }),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && (e.target as HTMLInputElement).blur(),
  })
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Nombre del canal o del programa</span>
          <input className="campo" value={nombre} maxLength={40} placeholder="Madrefoka" onChange={(e) => setNombre(e.target.value)} {...guardarAlSalir('nombre', nombre)} />
        </label>
        <div className="space-y-1">
          <span className="etiqueta">Logo</span>
          <div className="flex items-center gap-3">
            <img src={logoPerfil(p)} alt="" className="size-9 rounded object-contain" />
            <BotonSubir nombre="logo" onSubida={(logo) => poner({ logo })} onError={setError} />
            <button
              className="text-sm text-niebla underline"
              onClick={() => {
                const u = prompt('Pega la dirección de la imagen (https://…)')?.trim()
                if (u && /^https:\/\//i.test(u)) poner({ logo: u })
                else if (u) setError('El enlace tiene que empezar por https://')
              }}
            >
              Pegar enlace
            </button>
            {p.logo && (
              <button className="text-sm text-niebla underline" onClick={() => poner({ logo: '' })}>
                Quitar
              </button>
            )}
          </div>
          {error && <p className="text-sm text-oro" role="alert">{error}</p>}
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="etiqueta">Color principal</span>
        <div className="flex flex-wrap items-center gap-2">
          {COLORES_PERFIL.map((c) => (
            <button
              key={c}
              onClick={() => poner({ color: c }, true)}
              className={`size-8 rounded-md ring-offset-2 ring-offset-tinta ${p.color === c ? 'ring-2 ring-papel' : 'hover:ring-1 hover:ring-white/40'}`}
              style={{ background: c }}
              aria-label={`Color ${c}`}
              aria-pressed={p.color === c}
            />
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-niebla">
            <input type="color" value={p.color} onChange={(e) => poner({ color: e.target.value }, true)} className="h-8 w-10 cursor-pointer rounded border border-filo bg-transparent" />
            Otro
          </label>
        </div>
        {!compacto && <p className="text-sm text-niebla">Se usa en los botones del panel, en la página de los móviles y como acento de OBS (se puede cambiar aparte en «Diseño de OBS»).</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="etiqueta">Canal de Twitch (opcional)</span>
          <input className="campo" value={twitch} placeholder="madrefoka" onChange={(e) => setTwitch(e.target.value)} {...guardarAlSalir('twitch', twitch)} />
        </label>
        <label className="space-y-1">
          <span className="etiqueta">Canal de Kick (opcional)</span>
          <input className="campo" value={kick} placeholder="madrefoka" onChange={(e) => setKick(e.target.value)} {...guardarAlSalir('kick', kick)} />
        </label>
      </div>
    </div>
  )
}

export function SeccionPerfil({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  return (
    <section className="panel space-y-3 p-5">
      <h2 className="font-display text-xl font-bold">Perfil del streamer</h2>
      <p className="text-niebla">Tu nombre, logo y color. Salen en el panel y en la página de los móviles, para que la app lleve tu marca.</p>
      <CamposPerfil v={v} enviar={enviar} />
    </section>
  )
}

/* ───────────── Asistente de la primera vez ───────────── */

const PASOS = ['Tu canal', 'OBS', 'Los móviles', 'Tablet', 'Listo'] as const

export function Asistente({ v, enviar, alCerrar, alAbrirJuego, alAbrirChat, alEmpezarTour }: {
  v: VistaControl
  enviar: Enviar
  alCerrar: () => void
  alAbrirJuego: (id: string) => void
  alAbrirChat: () => void
  alEmpezarTour: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [paso, setPaso] = useState(0)
  const [tablet, setTablet] = useState<boolean | null>(null)
  const s = v.sistema
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const terminar = (despues?: () => void) => {
    enviar(null, { t: 'primeraVez', hecho: { asistente: true } })
    ref.current?.close()
    alCerrar()
    despues?.()
  }
  const urlObs = `${location.origin}/overlay`
  const conChat = !!(v.perfil.twitch || v.perfil.kick)
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        terminar()
      }}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-xl border border-filo bg-tinta p-0 text-papel shadow-2xl backdrop:bg-black/70"
      aria-labelledby="asistente-titulo"
    >
      <div className="flex items-center gap-3 border-b border-filo px-6 py-4">
        <img src={logoPerfil(v.perfil)} alt="" className="size-8 object-contain" />
        <h2 id="asistente-titulo" className="font-display text-2xl font-bold">
          {paso === 0 ? 'Bienvenido a Otakufoka' : PASOS[paso]}
        </h2>
        <button className="ml-auto text-sm text-niebla underline" onClick={() => terminar()}>
          Saltar
        </button>
      </div>
      <ol className="flex gap-1 px-6 pt-4" aria-label="Pasos">
        {PASOS.map((t, i) => (
          <li key={t} className="flex-1">
            <span className={`block h-1 rounded-full ${i <= paso ? 'bg-marca' : 'bg-white/10'}`} />
            <span className={`mt-1 block text-xs ${i === paso ? 'text-papel' : 'text-niebla'}`}>{t}</span>
          </li>
        ))}
      </ol>

      <div className="min-h-[22rem] space-y-4 px-6 py-5">
        {paso === 0 && (
          <>
            <p className="text-niebla">En cinco pasos dejas la app lista para tu directo. Empieza por tu canal: el nombre y el color salen en el panel y en los móviles.</p>
            <CamposPerfil v={v} enviar={enviar} compacto />
          </>
        )}
        {paso === 1 && (
          <>
            <ol className="list-decimal space-y-1.5 pl-5 text-niebla">
              <li>
                En OBS, en tu escena, pulsa <strong className="text-papel">+</strong> y añade una <strong className="text-papel">Fuente de navegador</strong>.
              </li>
              <li>Pega esta dirección, con ancho 1920 y alto 1080:</li>
            </ol>
            <div className="flex gap-2">
              <code className="campo flex items-center overflow-x-auto whitespace-nowrap">{urlObs}</code>
              <button className="boton" onClick={() => void navigator.clipboard?.writeText(urlObs)}>
                Copiar
              </button>
            </div>
            <ol start={3} className="list-decimal space-y-1.5 pl-5 text-niebla">
              <li>
                Ponla <strong className="text-papel">encima de las cámaras</strong>: el fondo es transparente.
              </li>
              <li>
                Las cámaras se ven a través de ella; no hace falta clave de color.
              </li>
            </ol>
            <p className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${s.pantallas.publica ? 'border-acierto/40 text-papel' : 'border-filo text-niebla'}`} role="status">
              <span className={`size-2.5 rounded-full ${s.pantallas.publica ? 'bg-acierto' : 'animate-pulse bg-white/30'}`} aria-hidden />
              {s.pantallas.publica ? 'OBS conectado. Ya lo tienes.' : 'Esperando a OBS… (puedes seguir y hacerlo luego)'}
            </p>
          </>
        )}
        {paso === 2 && (
          <>
            <p className="text-niebla">Los dos juegos se juegan con el móvil de cada invitado. No hay que instalar nada: entran con un QR o un código.</p>
            <ul className="space-y-2">
              {v.juegos.map((j) => (
                <li key={j.id} className="rounded-lg border border-filo p-3">
                  <span className="block font-semibold">{j.nombre}</span>
                  <span className="block text-sm text-niebla">{j.descripcion}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-niebla">Se puede entrar desde la misma wifi o desde casa de cada uno, por internet. La sala se abre en Inicio o en la página de cada juego.</p>
          </>
        )}
        {paso === 3 && (
          <>
            <p className="text-niebla">¿Vas a llevar los juegos desde una tablet o el móvil, en vez de desde este PC?</p>
            <div className="flex gap-2">
              <button className={`boton ${tablet === true ? 'boton-principal' : ''}`} onClick={() => setTablet(true)}>
                Sí, con tablet
              </button>
              <button className={`boton ${tablet === false ? 'boton-principal' : ''}`} onClick={() => setTablet(false)}>
                No, desde el PC
              </button>
            </div>
            {tablet && (
              <div className="flex flex-wrap items-start gap-4">
                <Tapado etiqueta="el QR de la tablet" bloque>
                  <div className="size-40 rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: s.qrPanel }} role="img" aria-label="QR para abrir el panel en la tablet" />
                </Tapado>
                <div className="space-y-1 text-sm text-niebla">
                  <p>Conecta la tablet a la misma wifi y escanea el QR.</p>
                  <p>
                    Te pedirá el PIN:{' '}
                    <Tapado etiqueta="el PIN">
                      <strong className="font-display text-lg tracking-[0.2em] text-oro">{s.pin}</strong>
                    </Tapado>
                  </p>
                  <p>Si Windows pregunta por el firewall, acepta para «Redes privadas».</p>
                </div>
              </div>
            )}
            {tablet === false && <p className="text-niebla">Perfecto. Si algún día quieres usar una, el QR está en Inicio.</p>}
          </>
        )}
        {paso === 4 && (
          <>
            <p className="text-niebla">Ya está. Abre la sala, que entren los móviles y empieza por el que quieras:</p>
            <div className="flex flex-wrap gap-2">
              {v.juegos.map((j) => (
                <button key={j.id} className="boton" onClick={() => terminar(() => alAbrirJuego(j.id))}>
                  {j.nombre}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-filo p-4">
              <p className="font-semibold">¿Te enseño el panel en 30 segundos?</p>
              <p className="text-sm text-niebla">Un recorrido rápido por el menú, los pilotos de estado y la vista previa de OBS.</p>
              <div className="mt-3 flex gap-2">
                <button className="boton boton-principal" onClick={() => terminar(alEmpezarTour)}>
                  Ver el tutorial
                </button>
                {!conChat && (
                  <button className="boton" onClick={() => terminar(alAbrirChat)}>
                    Conectar el chat
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-filo px-6 py-4">
        {paso > 0 && (
          <button className="boton" onClick={() => setPaso((p) => p - 1)}>
            Atrás
          </button>
        )}
        {paso < PASOS.length - 1 ? (
          <button className="boton boton-principal ml-auto" onClick={() => setPaso((p) => p + 1)}>
            Siguiente
          </button>
        ) : (
          <button className="boton ml-auto" onClick={() => terminar()}>
            Terminar
          </button>
        )}
      </div>
    </dialog>
  )
}

/* ───────────── Tutorial del panel ───────────── */

const PARADAS: { sel: string; titulo: string; texto: string }[] = [
  { sel: '[data-tour="menu"]', titulo: 'Los juegos', texto: 'Aquí están los juegos. Al abrir uno, OBS empieza a enseñarlo.' },
  { sel: '[data-tour="pilotos"]', titulo: 'Pilotos de estado', texto: 'OBS se enciende en rojo cuando la fuente de navegador está conectada; al lado, el chat y las tablets.' },
  { sel: '[data-tour="previa"]', titulo: 'Salida de OBS', texto: 'Lo que está saliendo ahora en el directo. Los cuadros son la parte transparente, donde se ven tus cámaras.' },
  { sel: '[data-tour="diseno"]', titulo: 'Diseño de OBS', texto: 'Mueve y cambia el tamaño de cada cosa del overlay, como en OBS, y elige colores y transparencia.' },
  { sel: '[data-tour="personajes"]', titulo: 'Animes y personajes', texto: 'Busca y filtra por pelo, poder, arma y más. Aquí añades los tuyos y corriges los que no te gusten.' },
  { sel: '[data-tour="chat"]', titulo: 'Chat', texto: 'Conecta Twitch y Kick para ver los dos chats juntos y que voten en El impostor quién creen que es. Hay un simulador para probar sin directo.' },
  { sel: '[data-tour="indice"]', titulo: 'Ajustes', texto: 'En Inicio tienes tu perfil, la tablet, los móviles, los atajos, la copia de seguridad y el historial.' },
]

export function Tutorial({ alCerrar, enviar }: { alCerrar: () => void; enviar: Enviar }) {
  const [i, setI] = useState(0)
  const [caja, setCaja] = useState<DOMRect | null>(null)
  const parada = PARADAS[i]
  useLayoutEffect(() => {
    const medir = () => {
      const el = document.querySelector(parada.sel)
      if (!el) return setCaja(null)
      el.scrollIntoView({ block: 'nearest' })
      setCaja(el.getBoundingClientRect())
    }
    medir()
    addEventListener('resize', medir)
    return () => removeEventListener('resize', medir)
  }, [parada.sel])
  const cerrar = () => {
    enviar(null, { t: 'primeraVez', hecho: { tour: true } })
    alCerrar()
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar()
      if (e.key === 'ArrowRight') setI((x) => Math.min(PARADAS.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  const m = 6
  // El globo va debajo o al lado del elemento, sin salirse de la pantalla.
  const abajo = caja ? caja.bottom + 180 < innerHeight : true
  const left = caja ? Math.min(Math.max(12, caja.left), innerWidth - 352) : innerWidth / 2 - 170
  const top = caja ? (abajo ? caja.bottom + 12 : Math.max(12, caja.top - 172)) : innerHeight / 2 - 80
  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      {caja ? (
        <div
          className="pointer-events-none absolute rounded-lg ring-2 ring-marca transition-all duration-200"
          style={{ left: caja.left - m, top: caja.top - m, width: caja.width + m * 2, height: caja.height + m * 2, boxShadow: '0 0 0 9999px rgba(5,8,14,.72)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(5,8,14,.72)]" />
      )}
      <div className="absolute w-[340px] rounded-lg border border-filo bg-tinta p-4 shadow-2xl" style={{ left, top }}>
        <p className="text-xs text-niebla">
          {i + 1} de {PARADAS.length}
        </p>
        <h2 id="tour-titulo" className="font-display text-xl font-bold">
          {parada.titulo}
        </h2>
        <p className="mt-1 text-sm text-niebla">{parada.texto}</p>
        <div className="mt-3 flex items-center gap-2">
          <button className="text-sm text-niebla underline" onClick={cerrar}>
            Salir
          </button>
          {i > 0 && (
            <button className="boton ml-auto" onClick={() => setI(i - 1)}>
              Atrás
            </button>
          )}
          <button className={`boton boton-principal ${i === 0 ? 'ml-auto' : ''}`} onClick={() => (i < PARADAS.length - 1 ? setI(i + 1) : cerrar())} autoFocus>
            {i < PARADAS.length - 1 ? 'Siguiente' : 'Entendido'}
          </button>
        </div>
      </div>
    </div>
  )
}
