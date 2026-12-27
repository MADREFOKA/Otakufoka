/**
 * Diseño de lo que sale en OBS: un tema común (colores, transparencia, esquinas) y, por juego, dónde va cada
 * elemento, de qué tamaño y si se enseña. Se edita en el panel (página Diseño) arrastrando sobre la vista previa.
 */

export type Tema = {
  /** Fondo de los recuadros. */
  panel: string
  /** 0 = transparente, 1 = opaco. */
  opacidad: number
  borde: string
  /** Color de realce: letras de opción, rondas, títulos pequeños. */
  acento: string
  texto: string
  suave: string
  acierto: string
  fallo: string
  /** Radio de las esquinas en px. */
  esquinas: number
  /** Desenfocar lo que hay detrás de los recuadros (efecto cristal). */
  cristal: boolean
}

export type Caja = { x: number; y: number; escala: number; visible: boolean }
export type Ancla = 'arriba' | 'abajo' | 'centro'
export type Elemento = Caja & { id: string; nombre: string; w: number; h: number; ancla: Ancla }

export type Diseno = { tema: Tema; juegos: Record<string, Record<string, Partial<Caja>>> }

export const TEMAS: { nombre: string; tema: Tema }[] = [
  {
    nombre: 'Clásico',
    tema: { panel: '#060a16', opacidad: 0.88, borde: '#e8a020', acento: '#e8a020', texto: '#ffffff', suave: '#8aa2c8', acierto: '#22c55e', fallo: '#ef4444', esquinas: 10, cristal: true },
  },
  {
    nombre: 'Rojo',
    tema: { panel: '#1a0608', opacidad: 0.9, borde: '#e8394a', acento: '#ff5a5f', texto: '#ffffff', suave: '#d9a3a8', acierto: '#22c55e', fallo: '#ffb020', esquinas: 6, cristal: true },
  },
  {
    nombre: 'Claro',
    tema: { panel: '#f6f4ee', opacidad: 0.94, borde: '#1b2240', acento: '#c2410c', texto: '#111827', suave: '#52607a', acierto: '#15803d', fallo: '#b91c1c', esquinas: 6, cristal: false },
  },
  {
    nombre: 'Cristal',
    tema: { panel: '#0b1029', opacidad: 0.45, borde: '#ffffff', acento: '#7dd3fc', texto: '#ffffff', suave: '#cbd5e1', acierto: '#34d399', fallo: '#f87171', esquinas: 14, cristal: true },
  },
  {
    nombre: 'TV',
    tema: { panel: '#0d1117', opacidad: 0.96, borde: '#0d1117', acento: '#f7bd45', texto: '#ffffff', suave: '#9aa4b2', acierto: '#16a34a', fallo: '#dc2626', esquinas: 0, cristal: false },
  },
]

export const TEMA_DEFECTO: Tema = TEMAS[0].tema

const HEX = /^#[0-9a-f]{6}$/i
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def
}

export function limpiarTema(t: unknown, base: Tema = TEMA_DEFECTO): Tema {
  const o = (t ?? {}) as Partial<Record<keyof Tema, unknown>>
  const color = (k: keyof Tema) => (typeof o[k] === 'string' && HEX.test(o[k] as string) ? (o[k] as string).toLowerCase() : (base[k] as string))
  return {
    panel: color('panel'),
    opacidad: num(o.opacidad ?? base.opacidad, 0, 1, base.opacidad),
    borde: color('borde'),
    acento: color('acento'),
    texto: color('texto'),
    suave: color('suave'),
    acierto: color('acierto'),
    fallo: color('fallo'),
    esquinas: Math.round(num(o.esquinas ?? base.esquinas, 0, 40, base.esquinas)),
    cristal: typeof o.cristal === 'boolean' ? o.cristal : base.cristal,
  }
}

export function limpiarCaja(c: unknown): Partial<Caja> {
  const o = (c ?? {}) as Partial<Record<keyof Caja, unknown>>
  const r: Partial<Caja> = {}
  if (o.x !== undefined) r.x = Math.round(num(o.x, -1920, 3840, 0))
  if (o.y !== undefined) r.y = Math.round(num(o.y, -1080, 2160, 0))
  if (o.escala !== undefined) r.escala = Math.round(num(o.escala, 0.2, 3, 1) * 100) / 100
  if (typeof o.visible === 'boolean') r.visible = o.visible
  return r
}

export const DISENO_VACIO: Diseno = { tema: TEMA_DEFECTO, juegos: {} }

export function limpiarDiseno(d: unknown): Diseno {
  const o = (d ?? {}) as Partial<Diseno>
  const juegos: Diseno['juegos'] = {}
  for (const [j, cajas] of Object.entries(o.juegos ?? {})) {
    if (!ELEMENTOS[j] || !cajas || typeof cajas !== 'object') continue
    juegos[j] = {}
    for (const [id, c] of Object.entries(cajas)) if (ELEMENTOS[j].some((e) => e.id === id)) juegos[j][id] = limpiarCaja(c)
  }
  return { tema: limpiarTema(o.tema), juegos }
}

/** Posición final de cada elemento: la guardada encima de la de por defecto. */
export function cajasDe(d: Diseno, juego: string): Record<string, Elemento> {
  const r: Record<string, Elemento> = {}
  for (const e of ELEMENTOS[juego] ?? []) r[e.id] = { ...e, ...(d.juegos[juego]?.[e.id] ?? {}) }
  return r
}

const el = (id: string, nombre: string, x: number, y: number, w: number, h: number, ancla: Ancla = 'arriba', visible = true, escala = 1): Elemento => ({ id, nombre, x, y, w, h, ancla, escala, visible })
/** Centrado en horizontal. */
const cx = (w: number) => Math.round((1920 - w) / 2)

/** Elementos que se pueden colocar en cada juego. `w` es el ancho real; `h`, el alto aproximado (para el editor). */
export const ELEMENTOS: Record<string, Elemento[]> = {
  impostor: [
    el('estado', 'Ronda y quién habla', cx(900), 40, 900, 120),
    el('jugadores', 'Jugadores', cx(1700), 1040, 1700, 150, 'abajo'),
    el('chat', 'Lo que vota el chat', 1520, 190, 360, 470),
    el('resultado', 'Resultado de la votación', cx(1000), 470, 1000, 300, 'centro'),
  ],
  torres: [
    el('estado', 'Turno', cx(900), 40, 900, 110),
    el('torre1', 'Torre del primer equipo', 40, 1050, 360, 860, 'abajo'),
    el('torre2', 'Torre del segundo equipo', 1520, 1050, 360, 860, 'abajo'),
    el('fuera1', 'No entran (primer equipo)', 420, 1050, 300, 300, 'abajo'),
    el('fuera2', 'No entran (segundo equipo)', 1200, 1050, 300, 300, 'abajo'),
    el('ultimo', 'Último personaje', cx(440), 1050, 440, 200, 'abajo'),
    el('final', 'Resultado de la ronda', cx(900), 480, 900, 480, 'centro'),
  ],
  adivina: [
    el('jugadores', 'Jugadores y personajes', cx(1800), 1040, 1800, 330, 'abajo'),
    el('fin', 'Final', cx(900), 340, 900, 500, 'centro'),
  ],
}
