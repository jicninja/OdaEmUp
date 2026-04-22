// Arena/walkable bounds for the HD 1280×720 canvas.
// Player y Enemy clampean su posición a estos límites en cada frame.
// ArenaController también los usa para detectar el borde derecho de
// transición. Importar siempre desde acá — evita que los valores
// diverjan entre sistemas.

export const ARENA_WIDTH = 1280
export const ARENA_HEIGHT = 720

export const WORLD_X_MIN = 64
export const WORLD_X_MAX = 1216
export const WORLD_Y_MIN = 440
export const WORLD_Y_MAX = 700
