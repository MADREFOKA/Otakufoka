import { useState } from 'react'
import type { EstadoConexion, Plataforma } from '../../shared/chat'
import type { VistaControl } from '../../shared/protocolo'
import type { VistaImpostorControl } from '../../shared/juegos/impostor'
import { useCuentaAtras } from '../comun/useReloj'
import type { Enviar } from './main'

const COLOR: Record<Plataforma, string> = { twitch: 'text-[#bf94ff]', kick: 'text-[#53fc18]', simulado: 'text-oro' }
const NOMBRE: Record<Plataforma, string> = { twitch: 'Twitch', kick: 'Kick', simulado: 'Sim' }

function Estado({ e }: { e: EstadoConexion }) {
  const punto =
    e.estado === 'conectado' ? 'bg-acierto' : e.estado === 'desconectado' ? 'bg-white/30' : 'bg-oro animate-pulse'
  const texto = {
    desconectado: 'Desconectado',
    'esperando-codigo': 'Esperando el código…',
    conectando: 'Conectando…',
    conectado: `Conectado a ${'canal' in e ? e.canal : ''}`,
    reconectando: 'Reconectando…',
  }[e.estado]
  return (
    <p className="flex items-center gap-2">
      <span className={`size-2.5 rounded-full ${punto}`} aria-hidden />
      {texto}
    </p>
  )
}

function Twitch({ e, listo, enviar }: { e: EstadoConexion; listo: boolean; enviar: Enviar }) {
  const restante = useCuentaAtras(e.estado === 'esperando-codigo' ? e.caduca : null)
  const error = 'error' in e ? e.error : undefined
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-xl font-bold">Twitch</h2>
        <div className="ml-auto text-sm text-niebla">
          <Estado e={e} />
        </div>
      </div>
      {e.estado === 'esperando-codigo' ? (
        <div className="space-y-3">
          <p className="text-niebla">Abre la página de Twitch con la cuenta del canal y confirma este código:</p>
          <p className="font-display text-4xl font-extrabold tracking-[0.2em] text-oro">{e.codigo}</p>
          <div className="flex flex-wrap gap-2">
            <a className="boton boton-principal" href={e.url} target="_blank" rel="noreferrer">
              Abrir Twitch
            </a>
            <button className="boton" onClick={() => enviar(null, { t: 'twitchDesconectar' })}>
              Cancelar
            </button>
          </div>
          {restante !== null && <p className="text-sm text-niebla">Caduca en {Math.ceil(restante / 60)} min.</p>}
        </div>
      ) : e.estado === 'desconectado' ? (
        <>
          <p className="text-niebla">Entras con la cuenta de tu canal y la app lee el chat. No escribe ni modera.</p>
          <button className="boton boton-principal" disabled={!listo} onClick={() => enviar(null, { t: 'twitchConectar' })}>
            Conectar Twitch
          </button>
          {!listo && <p className="text-sm text-oro">Falta el Client ID de Twitch en los ajustes.</p>}
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className="boton" onClick={() => enviar(null, { t: 'twitchDesconectar' })}>
            Desconectar
          </button>
          <button className="boton" onClick={() => confirm('Tendrás que volver a meter el código. ¿Cerrar sesión?') && enviar(null, { t: 'twitchDesconectar', olvidar: true })}>
            Cerrar sesión
          </button>
        </div>
      )}
      {error && <p className="text-sm text-oro">{error}</p>}
    </section>
  )
}

function Kick({ e, enviar }: { e: VistaControl['sistema']['chat']['kick']; enviar: Enviar }) {
  const [canal, setCanal] = useState('canal' in e && e.canal ? e.canal : '')
  const [id, setId] = useState(e.chatroomId ? String(e.chatroomId) : '')
  const error = 'error' in e ? e.error : undefined
  const conectado = e.estado !== 'desconectado'
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-xl font-bold">Kick</h2>
        <div className="ml-auto text-sm text-niebla">
          <Estado e={e} />
        </div>
      </div>
      <form
        className="space-y-3"
        onSubmit={(x) => {
          x.preventDefault()
          enviar(null, { t: 'kickConectar', canal, chatroomId: Number(id) || undefined })
        }}
      >
        <label className="block space-y-1">
          <span className="etiqueta">Canal</span>
          <input className="campo" placeholder="nombre_del_canal" value={canal} onChange={(x) => setCanal(x.target.value)} disabled={conectado} />
        </label>
        <details className="text-sm text-niebla">
          <summary className="cursor-pointer">Si no encuentra el chat: Chatroom ID</summary>
          <div className="mt-2 space-y-1">
            <input className="campo" inputMode="numeric" placeholder="20840971" value={id} onChange={(x) => setId(x.target.value.replace(/\D/g, ''))} disabled={conectado} />
            <p>Ábrelo en el navegador: kick.com/api/v2/channels/TU_CANAL y busca «chatroom»: {'{'}«id»: …{'}'}.</p>
          </div>
        </details>
        {conectado ? (
          <button type="button" className="boton" onClick={() => enviar(null, { t: 'kickDesconectar' })}>
            Desconectar
          </button>
        ) : (
          <button className="boton boton-principal" disabled={!canal.trim() && !id}>
            Conectar Kick
          </button>
        )}
      </form>
      <p className="text-sm text-niebla">Solo lee el chat; no hace falta iniciar sesión.</p>
      {error && <p className="text-sm text-oro">{error}</p>}
    </section>
  )
}

const FRASES = ['¡Es el impostor!', 'jajaja', 'Yo digo que es Goku', 'gg', '¿Cuándo empieza?']

function Simulador({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const [usuario, setUsuario] = useState('tester')
  const [texto, setTexto] = useState('')
  const [plataforma, setPlataforma] = useState<'simulado' | 'twitch' | 'kick'>('simulado')
  const im = v.juego === 'impostor' ? (v.control.impostor as VistaImpostorControl | undefined) : undefined
  const votando = im?.votaChat && (im.fase === 'ronda' || im.fase === 'votar') ? im.jugadores.length : 0
  const lluvia = (n: number, generar: (i: number) => string) => {
    for (let i = 0; i < n; i++) enviar(null, { t: 'simular', usuario: `espectador${i + 1}`, texto: generar(i), plataforma: i % 3 === 0 ? 'kick' : 'twitch' })
  }
  return (
    <section className="panel space-y-3 p-5">
      <h2 className="font-display text-xl font-bold">Simulador de chat</h2>
      <p className="text-sm text-niebla">Para probar sin estar en directo. Los mensajes llegan al juego como si fueran del chat.</p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(x) => {
          x.preventDefault()
          if (!texto.trim()) return
          enviar(null, { t: 'simular', usuario, texto, plataforma: plataforma === 'simulado' ? undefined : plataforma })
          setTexto('')
        }}
      >
        <input className="campo w-36 flex-none" aria-label="Usuario" value={usuario} onChange={(x) => setUsuario(x.target.value)} />
        <input className="campo min-w-40 flex-1" aria-label="Mensaje" placeholder="Escribe un mensaje…" value={texto} onChange={(x) => setTexto(x.target.value)} />
        <select className="campo w-28 flex-none" aria-label="Plataforma" value={plataforma} onChange={(x) => setPlataforma(x.target.value as typeof plataforma)}>
          <option value="simulado">Sim</option>
          <option value="twitch">Twitch</option>
          <option value="kick">Kick</option>
        </select>
        <button className="boton">Enviar</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <button className="boton" onClick={() => lluvia(20, (i) => FRASES[i % FRASES.length])}>
          20 mensajes de golpe
        </button>
        {votando > 0 && (
          <button className="boton" onClick={() => lluvia(20, () => String(1 + Math.floor(Math.random() * votando)))}>
            20 votos al impostor
          </button>
        )}
      </div>
    </section>
  )
}

export function PanelChat({ v, enviar }: { v: VistaControl; enviar: Enviar }) {
  const c = v.sistema.chat
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="space-y-4">
        <Twitch e={c.twitch} listo={v.sistema.twitchListo} enviar={enviar} />
        <Kick e={c.kick} enviar={enviar} />
      </div>
      <div className="space-y-4">
        <Simulador v={v} enviar={enviar} />
        <section className="panel space-y-2 p-5">
          <h2 className="font-display text-xl font-bold">Últimos mensajes</h2>
          {c.ultimos.length === 0 && <p className="text-niebla">Todavía no ha llegado nada.</p>}
          <ul className="max-h-96 space-y-1 overflow-y-auto text-sm">
            {[...c.ultimos].reverse().map((m, i) => (
              <li key={`${m.cuando}-${i}`} className="truncate">
                <span className={`font-semibold ${COLOR[m.plataforma]}`}>{NOMBRE[m.plataforma]}</span>{' '}
                <strong>{m.usuario}</strong>
                {m.mod && <span className="ml-1 text-xs text-niebla">(mod)</span>}: {m.texto}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
