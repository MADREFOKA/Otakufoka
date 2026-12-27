/**
 * Datos con los que se relacionan personajes de animes distintos (pelo, poder, arma…). De aquí salen las pistas,
 * los parecidos, los filtros del buscador y el formulario de personajes propios.
 */
import type { Personaje } from './datos'

/** [id, nombre en los menús, cómo se dice en una pista]. Sin pista (null), el valor no se usa como pista. */
type Valor = readonly [id: string, nombre: string, pista: string | null]
export type IdCampo = 'papel' | 'sexo' | 'edad' | 'pelo' | 'poderes' | 'armas' | 'especie' | 'oficios' | 'rasgos' | 'caracter'
export type Campo = { id: IdCampo; nombre: string; varios: boolean; valores: readonly Valor[] }

const c = (id: IdCampo, nombre: string, varios: boolean, valores: Valor[]): Campo => ({ id, nombre, varios, valores })
const pelo = (id: string, nombre: string): Valor => [id, nombre, `tiene el pelo ${nombre.toLowerCase()}`]
const usa = (id: string, nombre: string, que = nombre.toLowerCase()): Valor => [id, nombre, `usa ${que}`]
const es = (id: string, nombre: string, que = nombre.toLowerCase()): Valor => [id, nombre, `es ${que}`]
const lleva = (id: string, nombre: string, que = nombre.toLowerCase()): Valor => [id, nombre, `lleva ${que}`]

export const CAMPOS: readonly Campo[] = [
  c('papel', 'Papel', false, [
    es('protagonista', 'Protagonista'), es('aliado', 'Aliado', 'del grupo del protagonista'), es('rival', 'Rival'), es('mentor', 'Mentor'), es('villano', 'Villano'),
    ['secundario', 'Secundario', null],
  ]),
  c('sexo', 'Sexo', false, [['hombre', 'Hombre', null], ['mujer', 'Mujer', 'es un personaje femenino'], ['otro', 'Otro', null]]),
  c('edad', 'Edad', false, [es('nino', 'Niño', 'de edad infantil'), ['adolescente', 'Adolescente', null], ['adulto', 'Adulto', null], es('anciano', 'Anciano', 'de edad avanzada')]),
  c('pelo', 'Pelo', true, [
    pelo('rubio', 'Rubio'), ['negro', 'Negro', null], pelo('castano', 'Castaño'), pelo('pelirrojo', 'Rojo o naranja'), pelo('blanco', 'Blanco o gris'), pelo('azul', 'Azul'),
    pelo('rosa', 'Rosa'), pelo('verde', 'Verde'), pelo('morado', 'Morado'), ['calvo', 'Sin pelo', 'no tiene pelo'],
  ]),
  c('poderes', 'Poder', true, [
    usa('fuego', 'Fuego', 'el fuego'), usa('rayo', 'Rayo', 'el rayo o la electricidad'), usa('agua', 'Agua', 'el agua'), usa('hielo', 'Hielo', 'el hielo'), usa('viento', 'Viento', 'el viento'),
    usa('tierra', 'Tierra o arena', 'la tierra o la arena'), usa('luz', 'Luz o sagrado', 'la luz o un poder sagrado'), usa('oscuridad', 'Oscuridad', 'las sombras o la oscuridad'),
    usa('sangre', 'Sangre', 'la sangre'), usa('veneno', 'Veneno', 'veneno'), usa('plantas', 'Plantas', 'las plantas'), usa('sonido', 'Sonido', 'el sonido o la voz'),
    usa('explosion', 'Explosiones', 'explosiones'), usa('gravedad', 'Gravedad', 'la gravedad'), usa('espacio', 'Espacio o tiempo', 'el espacio o el tiempo'),
    ['curacion', 'Curación', 'puede curar o regenerarse'], ['fuerza', 'Fuerza', 'destaca por su fuerza'], ['velocidad', 'Velocidad', 'destaca por su velocidad'],
    ['mente', 'Mente', 'tiene poderes mentales'], ['transformacion', 'Transformación', 'puede transformarse'], ['invocacion', 'Invocación', 'invoca o controla criaturas'],
    ['creacion', 'Creación', 'crea objetos con su poder'], ['defensa', 'Defensa', 'tiene un cuerpo durísimo'], ['anulacion', 'Anulación', 'anula los poderes de otros'],
    ['destruccion', 'Destrucción', 'destruye lo que toca'], ['inmortal', 'Inmortalidad', 'no envejece o no puede morir'], ['energia', 'Energía', 'usa su energía interior o magia'],
    ['sin', 'Sin poderes', 'no tiene poderes'],
  ]),
  c('armas', 'Arma', true, [
    usa('espada', 'Espada', 'una espada'), usa('arco', 'Arco', 'un arco'), usa('lanza', 'Lanza', 'una lanza'), usa('pistola', 'Arma de fuego', 'armas de fuego'), usa('dagas', 'Cuchillos o dagas', 'cuchillos o dagas'),
    usa('hacha', 'Hacha o maza', 'un hacha, un martillo o una maza'), usa('guadana', 'Guadaña', 'una guadaña'), usa('baston', 'Bastón', 'un bastón o una vara'), usa('hilos', 'Hilos', 'hilos'),
    usa('cadenas', 'Cadenas', 'cadenas'), usa('latigo', 'Látigo', 'un látigo'), usa('cartas', 'Cartas', 'cartas'), usa('garras', 'Garras', 'garras'), usa('tentaculos', 'Tentáculos', 'tentáculos'),
    usa('mecha', 'Mecha', 'un robot gigante'), ['punos', 'Puños', 'pelea con el cuerpo'], ['otra', 'Otra', 'usa un arma poco común'], ['ninguna', 'Ninguna', null],
  ]),
  c('especie', 'Especie', false, [
    ['humano', 'Humano', null], es('demonio', 'Demonio', 'un demonio'), es('dios', 'Dios', 'una divinidad'), es('animal', 'Animal', 'un animal'), es('artificial', 'Robot o ser artificial', 'un robot o un ser artificial'),
    es('alienigena', 'Alienígena', 'de otro planeta'), es('hibrido', 'Híbrido', 'medio humano o una mezcla de especies'), es('vampiro', 'Vampiro', 'un vampiro'), es('espiritu', 'Espíritu', 'un espíritu o un fantasma'),
    es('monstruo', 'Monstruo', 'un monstruo'), es('elfo', 'Elfo o enano', 'de raza élfica o enana'), es('gigante', 'Gigante', 'gigante'), es('dragon', 'Dragón', 'un dragón'), ['otro', 'Otra', 'no es humano'],
  ]),
  c('oficios', 'Oficio', true, [
    es('ninja', 'Ninja'), es('pirata', 'Pirata'), es('estudiante', 'Estudiante'), es('cazador', 'Cazador', 'cazador o cazarrecompensas'), es('militar', 'Militar'), es('hechicero', 'Hechicero', 'mago o hechicero'),
    es('heroe', 'Héroe', 'un héroe'), es('medico', 'Médico', 'médico o cuida heridos'), es('realeza', 'Realeza o nobleza', 'de la realeza o la nobleza'), es('detective', 'Detective'), es('policia', 'Policía'),
    es('criminal', 'Criminal', 'un criminal'), es('maestro', 'Maestro', 'maestro o entrenador'), ['cocinero', 'Cocinero', 'cocina muy bien'], ['musica', 'Música o espectáculo', 'se dedica a la música o al espectáculo'],
    es('deportista', 'Deportista'), es('mecanico', 'Mecánico'), es('samurai', 'Samurái'), es('caballero', 'Caballero', 'un caballero'), es('guerrero', 'Guerrero', 'un guerrero'),
    es('artesmarciales', 'Artes marciales', 'experto en artes marciales'), es('sirviente', 'Sirviente', 'sirviente o mayordomo'), es('cientifico', 'Científico'), ['empresa', 'Negocios', 'tiene un negocio o trabaja en una empresa'],
    es('camarero', 'Camarero'), es('piloto', 'Piloto'), es('espia', 'Espía'), es('exorcista', 'Exorcista'), es('bombero', 'Bombero'), es('religioso', 'Religioso', 'una persona religiosa'),
    es('entrenador', 'Entrenador de criaturas'), es('aventurero', 'Aventurero'), ['lider', 'Líder', 'manda en un grupo'],
  ]),
  c('rasgos', 'Rasgos', true, [
    lleva('gafas', 'Gafas'), ['cicatriz', 'Cicatriz', 'tiene una cicatriz'], lleva('mascara', 'Máscara', 'máscara o la ha llevado'), ['parche', 'Un ojo tapado', 'lleva un ojo tapado'], ['tatuaje', 'Tatuaje o marca', 'tiene un tatuaje o una marca'],
    lleva('sombrero', 'Sombrero o gorra', 'algo en la cabeza'), ['cuernos', 'Cuernos', 'tiene cuernos'], ['cola', 'Cola', 'tiene cola'], ['orejas', 'Orejas especiales', 'tiene orejas que llaman la atención'], ['alas', 'Alas', 'tiene alas'],
    lleva('vendas', 'Vendas'), lleva('capa', 'Capa', 'capa o abrigo largo'), lleva('cinta', 'Cinta o diadema', 'cinta, lazo o diadema'), lleva('pendientes', 'Pendientes'), ['protesis', 'Prótesis', 'tiene alguna parte del cuerpo artificial'], lleva('bufanda', 'Bufanda'),
  ]),
  c('caracter', 'Carácter', true, [
    es('comilon', 'Comilón', 'de comer mucho'), es('serio', 'Serio', 'de carácter serio'), es('gracioso', 'Gracioso', 'de los que hacen reír'), es('genio', 'Genio', 'muy inteligente'), es('vago', 'Vago', 'bastante vago'),
    es('orgulloso', 'Orgulloso', 'de carácter orgulloso'), es('cobarde', 'Cobarde', 'bastante cobarde'), es('mujeriego', 'Ligón', 'de los que siempre intentan ligar'), es('amable', 'Amable'), es('frio', 'Frío', 'de carácter frío'),
    es('cruel', 'Cruel'), ['enfadon', 'Enfadón', 'se enfada con facilidad'], es('timido', 'Tímido', 'de carácter tímido'), ['energico', 'Enérgico', 'tiene muchísima energía'], ['loco', 'Alocado', 'está un poco mal de la cabeza'], es('misterioso', 'Misterioso', 'de carácter misterioso'),
  ]),
]

export const campo = (id: IdCampo) => CAMPOS.find((x) => x.id === id)!

/** Valores de un personaje en un campo, siempre como lista. */
export const valoresDe = (p: Personaje, id: IdCampo): string[] => {
  const v = p[id]
  return Array.isArray(v) ? v : v ? [v] : []
}

export const nombreValor = (id: IdCampo, valor: string) => campo(id).valores.find((v) => v[0] === valor)?.[1] ?? valor

/** Todos sus datos como «campo:valor», para comparar. */
export const etiquetas = (p: Personaje): string[] => CAMPOS.flatMap((x) => valoresDe(p, x.id).map((v) => `${x.id}:${v}`))

/** «usa el rayo», o null si ese dato no sirve de pista. */
export function textoPista(etiqueta: string): string | null {
  const [id, valor] = etiqueta.split(':')
  return CAMPOS.find((x) => x.id === id)?.valores.find((v) => v[0] === valor)?.[2] ?? null
}

/** Cuántos personajes tienen cada dato. */
export function contarEtiquetas(l: Personaje[]): Map<string, number> {
  const n = new Map<string, number>()
  for (const p of l) for (const e of etiquetas(p)) n.set(e, (n.get(e) ?? 0) + 1)
  return n
}
