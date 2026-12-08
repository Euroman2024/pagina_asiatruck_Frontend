/**
 * Piezas del motor 3D (diésel de 6 cilindros en línea, genérico: no reproduce ningún motor de marca).
 * Cada pieza lleva al catálogo: a la primera categoría cuyo nombre contenga una de sus `categorias`,
 * o, si no hay ninguna, a la búsqueda de `buscar`.
 */
export interface Pieza {
  id: IdPieza;
  nombre: string;
  descripcion: string;
  /** Palabras para encontrar su categoría (sin tildes, en minúsculas) */
  categorias: string[];
  /** Término de búsqueda si no se encuentra la categoría */
  buscar: string;
  /** Hacia dónde se separa en la vista explosionada [x, y, z] */
  separacion: [number, number, number];
}

export type IdPieza =
  | "tapa"
  | "culata"
  | "inyeccion"
  | "pistones"
  | "bloque"
  | "ciguenal"
  | "carter"
  | "turbo"
  | "escape"
  | "filtroAire"
  | "filtroAceite"
  | "ventilador"
  | "radiador"
  | "alternador"
  | "arranque"
  | "volante";

export const PIEZAS: Pieza[] = [
  {
    id: "tapa",
    nombre: "Tapa de válvulas",
    descripcion: "Cubre el tren de válvulas y evita fugas de aceite. Su empaque es de los cambios más frecuentes.",
    categorias: ["motor", "empaque"],
    buscar: "tapa",
    separacion: [0, 2.6, 0],
  },
  {
    id: "culata",
    nombre: "Culata",
    descripcion: "Cierra los cilindros por arriba y aloja válvulas, asientos y conductos de admisión y escape.",
    categorias: ["motor"],
    buscar: "culata",
    separacion: [0, 1.7, 0],
  },
  {
    id: "inyeccion",
    nombre: "Inyectores y riel",
    descripcion: "Pulverizan el diésel a alta presión dentro de cada cilindro. Uno por cilindro, alimentados por el riel común.",
    categorias: ["inyeccion", "combustible", "motor"],
    buscar: "inyector",
    separacion: [0, 2.4, -1.4],
  },
  {
    id: "pistones",
    nombre: "Pistones y bielas",
    descripcion: "Reciben la fuerza de la combustión y la transmiten al cigüeñal. Llevan anillos que sellan contra la camisa.",
    categorias: ["motor"],
    buscar: "piston",
    separacion: [0, 0.95, 0],
  },
  {
    id: "bloque",
    nombre: "Bloque del motor",
    descripcion: "La estructura principal: contiene los cilindros, las camisas y los conductos de agua y aceite.",
    categorias: ["motor"],
    buscar: "motor",
    separacion: [0, 0, 0],
  },
  {
    id: "ciguenal",
    nombre: "Cigüeñal",
    descripcion: "Convierte el movimiento de subida y bajada de los pistones en giro. Gira sobre cojinetes de bancada.",
    categorias: ["motor"],
    buscar: "cojinete",
    separacion: [0, -1.1, 0],
  },
  {
    id: "carter",
    nombre: "Cárter de aceite",
    descripcion: "Depósito del aceite en la parte baja del motor. Desde aquí la bomba lo envía a todo el motor.",
    categorias: ["lubric", "aceite", "motor"],
    buscar: "aceite",
    separacion: [0, -2.2, 0],
  },
  {
    id: "turbo",
    nombre: "Turbocompresor",
    descripcion: "Usa los gases de escape para mover una turbina que comprime el aire de admisión: más potencia con el mismo motor.",
    categorias: ["turbo", "motor"],
    buscar: "turbo",
    separacion: [0.4, 1.2, 2.2],
  },
  {
    id: "escape",
    nombre: "Múltiple de escape",
    descripcion: "Recoge los gases de los seis cilindros y los lleva al turbo. Soporta temperaturas muy altas.",
    categorias: ["escape", "motor"],
    buscar: "escape",
    separacion: [0, 0.2, 1.6],
  },
  {
    id: "filtroAire",
    nombre: "Filtro de aire",
    descripcion: "Limpia el aire antes de que entre al turbo. Un filtro saturado hace perder potencia y gastar más combustible.",
    categorias: ["filtro"],
    buscar: "filtro de aire",
    separacion: [1.6, 1.2, 1.6],
  },
  {
    id: "filtroAceite",
    nombre: "Filtro de aceite",
    descripcion: "Retiene las partículas del aceite. Se cambia junto con el aceite en cada mantenimiento.",
    categorias: ["filtro"],
    buscar: "filtro de aceite",
    separacion: [0, -0.6, -1.8],
  },
  {
    id: "ventilador",
    nombre: "Ventilador y bomba de agua",
    descripcion: "El ventilador fuerza el aire por el radiador; la bomba de agua hace circular el refrigerante por el motor.",
    categorias: ["refrigera", "enfriamiento"],
    buscar: "ventilador",
    separacion: [-1.6, 0, 0],
  },
  {
    id: "radiador",
    nombre: "Radiador",
    descripcion: "Enfría el refrigerante que sale caliente del motor. Mantiene la temperatura de trabajo estable.",
    categorias: ["refrigera", "enfriamiento", "radiador"],
    buscar: "radiador",
    separacion: [-3, 0, 0],
  },
  {
    id: "alternador",
    nombre: "Alternador",
    descripcion: "Genera la electricidad del camión y carga las baterías mientras el motor está encendido.",
    categorias: ["electric"],
    buscar: "alternador",
    separacion: [-1.2, 0.6, 1.2],
  },
  {
    id: "arranque",
    nombre: "Motor de arranque",
    descripcion: "Hace girar el volante para encender el motor. Exige mucha corriente de las baterías.",
    categorias: ["electric"],
    buscar: "arranque",
    separacion: [1.2, -0.6, -1.4],
  },
  {
    id: "volante",
    nombre: "Volante y campana",
    descripcion: "El volante suaviza el giro y es donde se acopla el embrague, que conecta el motor con la caja de cambios.",
    categorias: ["transmision", "embrague"],
    buscar: "embrague",
    separacion: [2.2, 0, 0],
  },
];

export const PIEZA_POR_ID = Object.fromEntries(PIEZAS.map((p) => [p.id, p])) as Record<IdPieza, Pieza>;

/** Sin tildes y en minúsculas, para comparar nombres de categorías */
export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
