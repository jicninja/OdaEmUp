export const TINT_HURT = 0xff0000
export const TINT_TANK_WINDUP = 0xfff14b
export const TINT_I_FRAMES = 0xffffff

export const TINT_RUNNER = 0xe04b3a
export const TINT_TANK = 0x4fa84f

export const PLAYER_ANIMS = {
  idle: 'player-idle',
  walk: 'player-walk',
  attack: 'player-attack',
  death: 'player-death',
}

// Pivote visual horizontal del personaje dentro del frame 256x256.
// 0.5 = centrado. <0.5 = el personaje está a la izquierda del centro del frame.
// Se usa para que al hacer flipX (girar) el personaje no "salte" horizontalmente.
export const FRAME_PIVOT_X = 0.65
export const FRAME_PIVOT_Y = 0.9

export const GRAPHICS_CONFIG = {}
