import type { ModuloJuego } from '../juego'
import type { InfoJuego } from '../protocolo'
import { adivina } from './adivina'
import { conHistorial } from './historiales'
import { impostor } from './impostor'

export const MODULOS: ModuloJuego[] = [impostor, adivina].map(conHistorial)

export const CATALOGO: InfoJuego[] = MODULOS.map((m) => ({ id: m.id, nombre: m.nombre, descripcion: m.descripcion, disponible: true }))
