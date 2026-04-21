import Enemy from './Enemy.js'
import { TINT_TANK } from '../config/graphics.js'

export default class Tank extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, {
      type: 'tank',
      hp: 60,
      speed: 50,
      contactDamage: 10,
      attackDamage: 20,
      attackWindup: 300,
      attackActive: 140,
      attackRecover: 400,
      attackRange: 56,
      attackCooldown: 1000,
      knockbackOnHit: 20,
      iframesMs: 600,
      tint: TINT_TANK,
      scale: 1.15,
      attackTimeScale: 0.6,
      windupTell: true,
    })
  }
}
