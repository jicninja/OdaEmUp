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

// Pivote visual horizontal del personaje dentro del frame.
// 0.5 = centrado. Se usa para que al hacer flipX (girar) el personaje no
// "salte" horizontalmente. Player y Enemy usan pivotes distintos porque
// viven en sheets distintos (clota/ 128x128 vs player_*.png 256x256 viejos).
export const PLAYER_PIVOT_X = 0.5
export const PLAYER_PIVOT_Y = 0.9

// Enemy (sheets re-skin 256x256). Medido sobre player_idle.png:
// bbox promedio del bicho = x:70..218 (cola incluída), y:12..223.
// Centro del cuerpo (sin cola) ≈ 159, pies ≈ 223.
//   PIVOT_X = 159/256 ≈ 0.62 — pivote horizontal sobre el torso/pies
//   PIVOT_Y = 223/256 ≈ 0.87 — pivote vertical a la altura de los pies
// Body físico = solo torso+patas (se deja fuera la cola y el padding vacío).
// OFFSET_X se calcula en runtime porque flipX mueve el cuerpo visible.
export const ENEMY_FRAME_SIZE = 256
export const ENEMY_PIVOT_X = 0.62
export const ENEMY_PIVOT_Y = 0.75
export const ENEMY_BODY_WIDTH = 120
export const ENEMY_BODY_HEIGHT = 200
// En frame sin flip: cuerpo empieza ~x=104 (cola está entre 70..100).
export const ENEMY_BODY_OFFSET_X = 104
export const ENEMY_BODY_OFFSET_Y = 20

export const GRAPHICS_CONFIG = {}
