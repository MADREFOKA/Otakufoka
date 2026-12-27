/** Subir imágenes (el logo y las de los personajes propios). */
import { useState } from 'react'
import { pinGuardado } from '../comun/conexion'

async function subir(f: File): Promise<string> {
  const pin = pinGuardado()
  const r = await fetch(`/api/medios?nombre=${encodeURIComponent(f.name)}`, { method: 'POST', headers: pin ? { 'X-Pin': pin } : {}, body: f })
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; nombre?: string; error?: string }
  if (!j.ok || !j.nombre) throw new Error(j.error ?? `error ${r.status}`)
  return j.nombre
}

/** Reduce una foto antes de subirla: así pesa poco y llega bien a los móviles por internet. */
async function reducir(f: File, nombre: string): Promise<File> {
  const b = await createImageBitmap(f).catch(() => null)
  if (!b) throw new Error('ese archivo no es una imagen que se pueda leer')
  const k = Math.min(1, 640 / Math.max(b.width, b.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(b.width * k))
  c.height = Math.max(1, Math.round(b.height * k))
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.85))
  if (!blob) throw new Error('no se ha podido leer la imagen')
  return new File([blob], `${nombre}-${Date.now().toString(36)}.${blob.type.split('/')[1]}`, { type: blob.type })
}

export function BotonSubir({ nombre, className = '', onSubida, onError, onOcupado }: {
  /** Para el nombre del archivo. */
  nombre: string
  className?: string
  onSubida: (archivo: string) => void
  onError: (texto: string) => void
  onOcupado?: (si: boolean) => void
}) {
  const [subiendo, setSubiendo] = useState(false)
  const ocupar = (si: boolean) => {
    setSubiendo(si)
    onOcupado?.(si)
  }
  return (
    <label className={`boton text-sm focus-within:outline-2 ${subiendo ? 'opacity-50' : ''} ${className}`}>
      {subiendo ? 'Subiendo…' : 'Subir imagen'}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={subiendo}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          ocupar(true)
          onError('')
          try {
            onSubida(await subir(await reducir(f, nombre)))
          } catch (x) {
            onError(`No se ha podido subir: ${(x as Error).message}.`)
          }
          ocupar(false)
        }}
      />
    </label>
  )
}
