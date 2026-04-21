import Enemy from './Enemy.js'
import { TINT_RUNNER } from '../config/graphics.js'

export default class Runner extends Enemy {
  constructor(scene, x, y) {
    super(scene, x, y, {
      type: 'runner',
      hp: 20,
      speed: 70,
      contactDamage: 5,
      attackDamage: 10,
      attackWindup: 120,
      attackActive: 100,
      attackRecover: 150,
      attackRange: 40,
      attackCooldown: 600,
      knockbackOnHit: 20,
      iframesMs: 600,
      tint: TINT_RUNNER,
      scale: 0.9,
      attackTimeScale: 1.27,
    })
  }
}
