/** Chat de Twitch y Kick (y el simulador) con un formato común. */

export type Plataforma = 'twitch' | 'kick' | 'simulado'

export type MensajeChat = {
  plataforma: Plataforma
  /** Id del usuario en su plataforma (para no contar dos veces a la misma persona). */
  usuarioId: string
  /** Nombre visible. */
  usuario: string
  texto: string
  mod: boolean
  sub: boolean
  /** El dueño del canal. */
  streamer: boolean
  /** Milisegundos. */
  cuando: number
}

export type EstadoConexion =
  | { estado: 'desconectado'; error?: string }
  | { estado: 'esperando-codigo'; codigo: string; url: string; caduca: number }
  | { estado: 'conectando'; canal?: string }
  | { estado: 'conectado'; canal: string }
  | { estado: 'reconectando'; canal: string; error?: string }

export type InfoChat = {
  twitch: EstadoConexion
  kick: EstadoConexion & { chatroomId?: number }
  /** Últimos mensajes (los más nuevos al final). */
  ultimos: MensajeChat[]
}

/** Acciones de sistema para el chat (juego = null). */
export type AccionChat =
  | { t: 'twitchConectar' }
  | { t: 'twitchDesconectar'; /** también borra la sesión guardada */ olvidar?: boolean }
  | { t: 'kickConectar'; canal: string; chatroomId?: number }
  | { t: 'kickDesconectar' }
  | { t: 'simular'; usuario: string; texto: string; plataforma?: 'twitch' | 'kick'; mod?: boolean }
  | { t: 'timeout'; plataforma: Plataforma; usuarioId: string; usuario: string; segundos: number; motivo?: string }
  | { t: 'decir'; texto: string }
