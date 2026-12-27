# Otakufoka

App de juegos de anime para stream o vídeos, para jugar varios con el móvil. Es una app de Windows con:

- **Panel** para el presentador, en el PC o en una tablet de la misma wifi (con QR y PIN).
- **Overlay para OBS**: una fuente de navegador transparente que va encima de las cámaras.
- **Página para los móviles** de los jugadores, por la wifi o por internet.
- **Tres juegos**: El impostor, Adivina el personaje y Las torres.
- **Más de 1.000 personajes de más de 60 animes**, con pelo, poder, arma, oficio… para jugar por temas. Puedes añadir los tuyos.
- **Chat de Twitch y Kick**: vota quién cree que es el impostor.

## Usarla

1. Descarga el instalador de [Releases](https://github.com/MADREFOKA/Otakufoka/releases/latest). No está firmado, así que Windows puede avisar: «Más información» → «Ejecutar de todas formas». Las versiones nuevas se instalan desde la app (Inicio → App).
2. En OBS, añade una **Fuente de navegador** con la URL que sale en Inicio, a 1920×1080, encima de las cámaras.
3. Abre la sala en Inicio y que los jugadores escaneen el QR.

Se puede tener abierta a la vez que [OP-Fokagames](https://github.com/MADREFOKA/OP-Fokagames): usa el puerto 4810 y la carpeta `Documentos\Otakufoka`.

## Desarrollo

```
src/shared/   Lógica sin dependencias: juegos (módulos puros), diseño, protocolo
src/main/     Electron, servidor local, chat, datos y actualizaciones
src/web/      Pantallas: panel, overlay de OBS, móviles y puente PeerJS
datos/        Lista de animes y personajes (solo enlaces a imágenes, nunca imágenes)
web-publica/  Portada de GitHub Pages
```

`npm run typecheck`, `npm run build` y `npm test`. Para arrancar el núcleo sin Electron: `npm run servidor`.

Al llegar a `main` una `version` nueva en `package.json`, con su entrada en `src/shared/notas.ts`, se publica sola en Releases.
