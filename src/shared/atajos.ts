/**
 * Atajos: acciones de un toque para el teclado (también con la app en segundo plano) y para el Stream Deck
 * (acción «Sitio web» con «Acceder en segundo plano», o la de teclas).
 * Cada atajo vale para un juego; si ese juego no está abierto, no hace nada.
 */
export type Atajo = { id: string; juego: string | null; nombre: string; accion: Record<string, unknown> }

const a = (juego: string | null, id: string, nombre: string, accion: Record<string, unknown>): Atajo => ({ id: juego ? `${juego}.${id}` : id, juego, nombre, accion })

export const ATAJOS: Atajo[] = [
  a('impostor', 'empezar', 'Repartir cartas', { t: 'empezar' }),
  a('impostor', 'votar', 'Abrir votación', { t: 'votar' }),
  a('impostor', 'recuento', 'Cerrar votación', { t: 'recuento' }),
  a('impostor', 'siguiente', 'Siguiente ronda', { t: 'siguiente' }),
  a('impostor', 'otra', 'Otra partida', { t: 'otra' }),
  a('adivina', 'empezar', 'Repartir personajes', { t: 'empezar' }),
  a('adivina', 'turno', 'Siguiente turno', { t: 'siguienteTurno' }),
  a('torres', 'empezar', 'Empezar', { t: 'empezar' }),
  a('torres', 'pasar', 'Pasar el turno', { t: 'pasar' }),
  a('torres', 'rendirse', 'Enseñar las temáticas', { t: 'rendirse' }),
  a('torres', 'otra', 'Siguiente ronda', { t: 'otra' }),
]

export const atajo = (id: string) => ATAJOS.find((x) => x.id === id)

/**
 * Tecla en formato de Electron (accelerator): «F1», «Ctrl+Shift+A», «Alt+1». Solo letras, números, F1–F24 y
 * algunas teclas, con Ctrl / Alt / Shift.
 */
export function limpiarTecla(t: unknown): string | null {
  if (typeof t !== 'string') return null
  const partes = t.split('+').map((x) => x.trim()).filter(Boolean)
  if (!partes.length || partes.length > 4) return null
  const mods = partes.slice(0, -1).map((m) => ({ ctrl: 'Ctrl', control: 'Ctrl', alt: 'Alt', shift: 'Shift' })[m.toLowerCase()])
  if (mods.some((m) => !m) || new Set(mods).size !== mods.length) return null
  let k = partes.at(-1)!
  if (/^[a-z0-9]$/i.test(k)) k = k.toUpperCase()
  else if (/^f([1-9]|1\d|2[0-4])$/i.test(k)) k = k.toUpperCase()
  else if (!['Space', 'Enter', 'Backspace', 'Up', 'Down', 'Left', 'Right', 'PageUp', 'PageDown', 'Home', 'End', 'Insert', 'Delete', 'num0', 'num1', 'num2', 'num3', 'num4', 'num5', 'num6', 'num7', 'num8', 'num9'].includes(k)) return null
  // Una tecla sola (sin Ctrl/Alt) solo si es F1–F24 o del teclado numérico: si no, no se podría escribir con la app de fondo.
  const conMod = mods.some((m) => m === 'Ctrl' || m === 'Alt')
  if (!conMod && !/^F\d+$|^num\d$/.test(k)) return null
  const orden = ['Ctrl', 'Alt', 'Shift'].filter((m) => mods.includes(m))
  return [...orden, k].join('+')
}

/** Tecla a partir de un evento de teclado del navegador (para «Pulsa la tecla»). */
export function teclaDeEvento(e: { key: string; code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null
  let k: string
  if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3)
  else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5)
  else if (/^Numpad\d$/.test(e.code)) k = `num${e.code.slice(6)}`
  else if (/^F\d+$/.test(e.key)) k = e.key
  else k = ({ ' ': 'Space', Enter: 'Enter', Backspace: 'Backspace', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End', Insert: 'Insert', Delete: 'Delete' } as Record<string, string>)[e.key] ?? ''
  if (!k) return null
  return limpiarTecla([e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey ? 'Shift' : '', k].filter(Boolean).join('+'))
}
