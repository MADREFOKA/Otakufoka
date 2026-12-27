/** Escoger una temática de la lista (campo y valor, o un anime). La usan el móvil y el panel, para pensarla o adivinarla. */
import { useState } from 'react'
import { CAMPOS } from '../../shared/campos'

export type AnimeCorto = { id: string; nombre: string }

export function ElegirEtiqueta({ valor, onCambio, animes, etiqueta }: { valor: string; onCambio: (e: string) => void; animes: AnimeCorto[]; etiqueta: string }) {
  const [campo, setCampo] = useState(valor.split(':')[0] ?? '')
  const c = CAMPOS.find((x) => x.id === campo)
  return (
    <div className="grid grid-cols-2 gap-2">
      <select
        className="campo"
        aria-label={`${etiqueta}: de qué va`}
        value={campo}
        onChange={(e) => {
          setCampo(e.target.value)
          onCambio('')
        }}
      >
        <option value="">¿De qué va?</option>
        <option value="anime">Anime</option>
        {CAMPOS.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nombre}
          </option>
        ))}
      </select>
      <select className="campo" aria-label={`${etiqueta}: cuál`} disabled={!campo} value={valor} onChange={(e) => onCambio(e.target.value)}>
        <option value="">¿Cuál?</option>
        {campo === 'anime'
          ? [...animes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((a) => (
              <option key={a.id} value={`anime:${a.id}`}>
                {a.nombre}
              </option>
            ))
          : c?.valores.map(([id, nombre]) => (
              <option key={id} value={`${c.id}:${id}`}>
                {nombre}
              </option>
            ))}
      </select>
    </div>
  )
}

/** Pensar la temática: libre o de la lista. */
export function PensarTematica({ animes, onLista }: { animes: AnimeCorto[]; onLista: (t: { tipo: 'libre'; texto: string } | { tipo: 'lista'; etiquetas: string[] }) => void }) {
  const [tipo, setTipo] = useState<'libre' | 'lista'>('libre')
  const [texto, setTexto] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [dos, setDos] = useState(false)
  const lista = [a, ...(dos ? [b] : [])]
  const listo = tipo === 'libre' ? !!texto.trim() : lista.every(Boolean) && new Set(lista).size === lista.length
  return (
    <form
      className="space-y-3 text-left"
      onSubmit={(e) => {
        e.preventDefault()
        if (listo) onLista(tipo === 'libre' ? { tipo, texto: texto.trim() } : { tipo, etiquetas: lista })
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {(['libre', 'lista'] as const).map((x) => (
          <button key={x} type="button" aria-pressed={tipo === x} className={`boton ${tipo === x ? 'border-oro bg-oro/15' : ''}`} onClick={() => setTipo(x)}>
            {x === 'libre' ? 'Libre' : 'De la lista'}
          </button>
        ))}
      </div>
      {tipo === 'libre' ? (
        <>
          <input className="campo" maxLength={80} placeholder="Los que llegan tarde, los que han perdido un brazo…" aria-label="Temática" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <p className="text-sm text-niebla">La que se te ocurra. Tú dices si cada personaje entra o no.</p>
        </>
      ) : (
        <>
          <ElegirEtiqueta etiqueta="Temática" valor={a} onCambio={setA} animes={animes} />
          {dos && <ElegirEtiqueta etiqueta="Segunda parte" valor={b} onCambio={setB} animes={animes} />}
          <label className="flex items-center gap-2 text-sm text-niebla">
            <input type="checkbox" checked={dos} onChange={(e) => setDos(e.target.checked)} />
            Juntar dos (más difícil)
          </label>
          <p className="text-sm text-niebla">La app contesta sola.</p>
        </>
      )}
      <button className="boton boton-principal w-full" disabled={!listo}>
        Empezar con esta
      </button>
    </form>
  )
}
