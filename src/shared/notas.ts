/**
 * Notas de versión: se ven en la app (Inicio → pulsar la versión) y son las notas de cada release de GitHub
 * (`scripts/notas.mjs`). La más nueva, primero. Al subir `version` en package.json hay que añadir su entrada.
 */
export type Nota = { version: string; fecha: string; cambios: string[] }

export const NOTAS: Nota[] = [
  {
    version: '0.7.0',
    fecha: '2026-12-27',
    cambios: [
      '470 personajes nuevos en los animes más populares: One Piece, Naruto, Dragon Ball, Bleach, Ataque a los titanes, My Hero Academia, Jujutsu Kaisen, Kimetsu no Yaiba, Hunter x Hunter y once más. Ya son 1.113.',
      'Dificultad repasada según lo conocidos que son el personaje y su anime.',
      'Las imágenes de los animes con muchos personajes cargan antes, y ya no se confunden personajes con nombres parecidos.',
      'Tus cambios que ya vienen en la lista dejan de salir como «cambiado».',
    ],
  },
  {
    version: '0.6.0',
    fecha: '2026-12-27',
    cambios: [
      'Juego nuevo, Las torres: uno contra uno o por equipos. El rival piensa la temática secreta de tu torre (o la pone la app); por turnos decís personajes, los que cumplen suben, y quien adivina la suya se lleva el punto. Con móviles o en voz alta.',
      'Fama repasada: 123 personajes muy conocidos en vez de 457, y el resto repartido en cinco niveles.',
      'Animes y personajes: cambia lo conocido que es cada uno con un toque desde la lista, y revisa las fichas una detrás de otra con «Revisar uno a uno».',
      'De los personajes de la lista se guarda solo lo que cambias, así las correcciones de cada versión te siguen llegando.',
    ],
  },
  {
    version: '0.5.0',
    fecha: '2026-12-27',
    cambios: [
      'El impostor: el chat de Twitch y Kick puede votar quién cree que es, escribiendo el número o el nombre del jugador. Un voto por persona, y puede cambiarlo. No cuenta para la partida; al final OBS dice si el chat ha acertado.',
      'El recuadro del chat se coloca en «Diseño de OBS», y el resultado queda en el historial.',
    ],
  },
  {
    version: '0.4.0',
    fecha: '2026-12-27',
    cambios: ['Ya se puede conectar Twitch (página «Chat»): entras con la cuenta de tu canal y un código. La app solo pide permiso para leer el chat.', 'Adivina el personaje en OBS: con muchos jugadores las cartas se ajustan para caber abajo, y el orden final ya no las tapa.'],
  },
  {
    version: '0.3.0',
    fecha: '2026-12-27',
    cambios: [
      'Partidas por tema en los dos juegos: solo rubios, con espada, fuego, villanos, sin poderes… Se pueden combinar.',
      'Eliges de qué animes salen los personajes: uno, varios o todos. El panel dice cuántos pueden salir y los móviles, de qué va la partida.',
      'No se repiten los personajes que han salido hace poco.',
      'Las imágenes cargan bastante más rápido la primera vez.',
      'Tu logo subido se ve también en los móviles que entran por internet.',
      'Más simple: fuera la sección «Carpetas». El enlace a tu carpeta está ahora en «Copia de seguridad».',
    ],
  },
  {
    version: '0.2.1',
    fecha: '2026-12-27',
    cambios: ['La lista de «Animes y personajes» enseña las imágenes de los personajes que tienes en pantalla. La primera vez tardan un poco; después quedan guardadas en tu PC.'],
  },
  {
    version: '0.2.0',
    fecha: '2026-12-27',
    cambios: [
      'La lista de verdad: 643 personajes de 63 animes, con su imagen al jugar.',
      'Cada personaje lleva pelo, poder, arma, especie, oficio, rasgos, carácter y edad, para relacionar personajes de animes distintos.',
      'Nueva página «Animes y personajes»: busca, filtra, añade los tuyos (con imagen subida o enlace), cambia los de la lista o quítalos. Entran en la copia de seguridad.',
      'El impostor: las pistas y los parecidos salen de esos datos, y eliges si el parecido es del mismo anime, de otro o de cualquiera.',
    ],
  },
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
