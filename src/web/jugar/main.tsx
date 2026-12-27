import '../comun/estilos.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { limpiarNombre } from '../../shared/sala'
import type { VistaTorresJugador } from '../../shared/juegos/torres'
import { Torres } from './Torres'
import { Adivina, Impostor } from './Cartas'
import { useColorPerfil } from '../comun/perfil'
import type { VistaImpostorJugador } from '../../shared/juegos/impostor'
import type { VistaAdivinaJugador } from '../../shared/juegos/adivina'
import { guardarNombre, nombreGuardado, parametros, urlImagen, useJugador, type EstadoJugador } from './conexion'

const TEXTO: Record<EstadoJugador, string> = {
  conectando: 'Entrando en la sala…',
  conectado: '',
  reconectando: 'Se ha cortado la conexión. Reconectando…',
  'sin-sala': 'No encuentro la sala. ¿El código está bien y la app está abierta? Lo sigo intentando…',
  cerrada: 'La sala está cerrada ahora mismo. Esperando a que la abran…',
  llena: 'La sala está llena.',
  echado: 'El presentador te ha sacado de la sala.',
}

function PedirNombre({ alEntrar }: { alEntrar: (n: string) => void }) {
  const [n, setN] = useState(nombreGuardado())
  const { codigo } = parametros()
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <form
        className="panel w-full max-w-sm space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault()
          const l = limpiarNombre(n)
          if (!l) return
          guardarNombre(l)
          alEntrar(l)
        }}
      >
        <img src="logo.png" alt="" className="mx-auto size-24" />
        <h1 className="text-center font-display text-3xl font-extrabold texto-atardecer">Otakufoka</h1>
        {codigo && (
          <p className="text-niebla">
            Sala <strong className="font-display tracking-[0.2em] text-oro">{codigo}</strong>
          </p>
        )}
        <label className="block space-y-1">
          <span className="etiqueta">Tu nombre</span>
          <input className="campo text-lg" maxLength={20} autoComplete="nickname" value={n} onChange={(e) => setN(e.target.value)} autoFocus />
        </label>
        <button className="boton boton-principal w-full text-lg" disabled={!limpiarNombre(n)}>
          Entrar
        </button>
      </form>
    </main>
  )
}

function Logo({ src }: { src: string }) {
  const [rota, setRota] = useState(false)
  return <img src={src && !rota ? urlImagen(src) : 'logo.png'} alt="" onError={() => setRota(true)} className="size-8 rounded object-contain" />
}

function Sala({ nombre, cambiarNombre }: { nombre: string; cambiarNombre: () => void }) {
  const { vista, estado, jugar } = useJugador(nombre)
  useColorPerfil(vista?.perfil?.color)
  const p = vista?.perfil
  return (
    <main className="flex min-h-dvh flex-col p-5">
      {p?.nombre && (
        <div className="mb-3 flex items-center gap-2.5">
          <Logo key={p.logo} src={p.logo} />
          <span className="font-display text-xl font-bold">{p.nombre}</span>
          {(p.twitch || p.kick) && (
            <span className="ml-auto flex gap-2 text-sm">
              {p.twitch && <a className="text-niebla underline" href={`https://twitch.tv/${p.twitch}`} target="_blank" rel="noreferrer">Twitch</a>}
              {p.kick && <a className="text-niebla underline" href={`https://kick.com/${p.kick}`} target="_blank" rel="noreferrer">Kick</a>}
            </span>
          )}
        </div>
      )}
      <header className="flex items-center gap-3 text-sm text-niebla">
        <span>
          {vista ? (
            <>
              Sala <strong className="font-display tracking-[0.15em] text-oro">{vista.codigo}</strong> · {vista.yo.nombre}
            </>
          ) : (
            nombre
          )}
        </span>
        <button className="ml-auto underline" onClick={cambiarNombre}>
          Cambiar nombre
        </button>
      </header>
      <section className="grid flex-1 place-items-center py-6 text-center">
        {estado !== 'conectado' || !vista ? (
          <p className="max-w-xs text-lg text-niebla" role="status">
            {TEXTO[estado]}
          </p>
        ) : vista.juego === 'impostor' && vista.privada ? (
          <Impostor v={vista.privada as VistaImpostorJugador} jugar={jugar} />
        ) : vista.juego === 'torres' && vista.privada ? (
          <Torres v={vista.privada as VistaTorresJugador} jugar={jugar} />
        ) : vista.juego === 'adivina' && vista.privada ? (
          <Adivina v={vista.privada as VistaAdivinaJugador} jugar={jugar} />
        ) : (
          <div className="space-y-2">
            <p className="font-display text-2xl font-bold">Estás dentro</p>
            <p className="text-niebla">{vista.nombreJuego ? `Ahora: ${vista.nombreJuego}. Este juego se sigue en el directo.` : 'Esperando a que empiece un juego…'}</p>
          </div>
        )}
      </section>
    </main>
  )
}

function Jugar() {
  const [nombre, setNombre] = useState<string | null>(() => (new URLSearchParams(location.search).has('nombre') ? null : nombreGuardado() || null))
  if (!nombre) return <PedirNombre alEntrar={setNombre} />
  return <Sala key={nombre} nombre={nombre} cambiarNombre={() => setNombre(null)} />
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Jugar />
  </StrictMode>,
)
