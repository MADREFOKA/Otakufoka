/**
 * Notas de versión: se ven en la app (Inicio → pulsar la versión) y son las notas de cada release de GitHub
 * (`scripts/notas.mjs`). La más nueva, primero. Al subir `version` en package.json hay que añadir su entrada.
 */
export type Nota = { version: string; fecha: string; cambios: string[] }

export const NOTAS: Nota[] = [
  {
    version: '0.1.0',
    fecha: '2026-12-27',
    cambios: [
      'Primera versión de Otakufoka: panel en el PC y en la tablet, overlay para OBS, sala para los móviles, perfil, atajos, copia de seguridad e historial.',
      'El impostor y Adivina el personaje, con una lista corta de personajes de prueba. La lista grande llega en la próxima versión.',
      'Se puede tener abierta a la vez que OP-Fokagames.',
    ],
  },
]
