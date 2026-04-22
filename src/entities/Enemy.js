import Phaser from 'phaser'
import Hitbox from './Hitbox.js'
import { EVENTS } from '../utils/eventBus.js'
import { updateDepth } from '../utils/depth.js'
import {
  TINT_TANK_WINDUP,
  ENEMY_PIVOT_X,
  ENEMY_PIVOT_Y,
  ENEMY_FRAME_SIZE,
  ENEMY_BODY_WIDTH,
  ENEMY_BODY_HEIGHT,
  ENEMY_BODY_OFFSET_X,
  ENEMY_BODY_OFFSET_Y,
} from '../config/graphics.js'
import {
  WORLD_X_MIN as X_MIN,
  WORLD_X_MAX as X_MAX,
  WORLD_Y_MIN as Y_MIN,
  WORLD_Y_MAX as Y_MAX,
} from '../config/world.js'

const Z_ALIGN_TOLERANCE = 4
const Z_REALIGN_THRESHOLD = 32
const HURT_DURATION_MS = 250
const DEATH_FADE_MS = 300

function resolveDefaultTexture(scene) {
  if (scene.textures.exists('enemy_idle')) return 'enemy_idle'
  return 'enemy_dummy'
}

const DEFAULTS = {
  hp: 20,
  speed: 60,
  contactDamage: 0,
  attackDamage: 10,
  attackWindup: 180,
  attackActive: 100,
  attackRecover: 200,
  attackRange: 72,
  attackCooldown: 700,
  knockbackOnHit: 20,
  iframesMs: 600,
  tint: null,
  textureKey: null,
  type: 'enemy',
  scale: 1,
  attackTimeScale: 1,
  walkTimeScale: 1,
  windupTell: false,
}

export default class Enemy extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y, config = {}) {
    const cfg = { ...DEFAULTS, ...config }
    const textureKey = cfg.textureKey ?? resolveDefaultTexture(scene)
    super(scene, x, y, textureKey)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(ENEMY_PIVOT_X, ENEMY_PIVOT_Y)
    this.body.setAllowGravity(false)
    if (cfg.scale !== 1) this.setScale(cfg.scale)
    this._applyBody()

    if (cfg.tint != null) this.setTint(cfg.tint)
    this._usesEnemySheets = textureKey === 'enemy_idle'
    this._attackTimeScale = cfg.attackTimeScale
    this._walkTimeScale = cfg.walkTimeScale
    this._windupTell = cfg.windupTell
    if (this._usesEnemySheets && scene.anims.exists('enemy-idle')) {
      this.anims.play('enemy-idle', true)
    }

    this.type = cfg.type
    this.hp = cfg.hp
    this.maxHp = cfg.hp
    this.speed = cfg.speed
    this.contactDamage = cfg.contactDamage
    this.attackDamage = cfg.attackDamage
    this.attackWindup = cfg.attackWindup
    this.attackActive = cfg.attackActive
    this.attackRecover = cfg.attackRecover
    this.attackRange = cfg.attackRange
    this.attackCooldown = cfg.attackCooldown
    this.knockbackOnHit = cfg.knockbackOnHit
    this.iframesMs = cfg.iframesMs
    this.baseTint = cfg.tint

    this.state = 'IDLE'
    this.facing = -1
    this.iframesUntil = 0
    this.nextAttackAt = 0
    this.impactedSet = new Set()
    this.isAlive = true
    this.frozen = false

    this._spawnedAt = scene.time.now
    this._stateEnteredAt = scene.time.now
    this._attackPhase = null
    // Pending TimerEvents de la cadena windup → active → recover → idle.
    // Se cancelan en _die() y al entrar a HURT; si no, los callbacks siguen
    // llegando cuando el enemigo ya cambió de estado y, pese a los guards
    // de fase, abren ventanas donde una nueva hitbox podría spawnearse
    // fuera de tiempo.
    this._attackTimers = []

    // Sombra proyectada: mismo sprite, achatado y espejado en Y, tintado
    // en negro con transparencia. Se sincroniza frame/flip en update().
    this.shadow = scene.add.sprite(x, y, textureKey)
    this.shadow.setOrigin(ENEMY_PIVOT_X, ENEMY_PIVOT_Y)
    this.shadow.setTintFill(0x000000)
    this.shadow.setAlpha(0.35)
    this.shadow.setScale(cfg.scale, -cfg.scale * 0.4)
    this.shadow.setDepth(y - 1)

    scene.events.emit(EVENTS.ENEMY_SPAWNED, { enemy: this, type: this.type })
  }

  update(time, delta) {
    if (!this.isAlive || this.frozen) return
    const player = this.scene.player
    if (!player) return
    const dt = delta / 1000

    const prevFacing = this.facing
    if (player.x !== this.x) this.facing = Math.sign(player.x - this.x) || this.facing
    this.setFlipX(this.facing === -1)
    this.setOrigin(this.facing === -1 ? 1 - ENEMY_PIVOT_X : ENEMY_PIVOT_X, ENEMY_PIVOT_Y)
    if (this.facing !== prevFacing) this._applyBody()

    switch (this.state) {
      case 'IDLE':
        if (time - this._spawnedAt >= 200) this._setState('ALIGN_Z', time)
        break
      case 'ALIGN_Z':
        this._alignZ(player, dt, time)
        break
      case 'CHARGE_X':
        this._chargeX(player, dt, time)
        break
      case 'ATTACK':
      case 'HURT':
      case 'DEATH':
      default:
        break
    }

    this.y = Phaser.Math.Clamp(this.y, Y_MIN, Y_MAX)
    this.x = Phaser.Math.Clamp(this.x, X_MIN, X_MAX)
    updateDepth(this)
    this._syncShadow()
  }

  _syncShadow() {
    if (!this.shadow) return
    this.shadow.setPosition(this.x, this.y)
    this.shadow.setDepth(this.y - 1)
    this.shadow.setTexture(this.texture.key)
    if (this.frame) this.shadow.setFrame(this.frame.name)
    this.shadow.setFlipX(this.flipX)
    // Pivote de la sombra un pelín más arriba que el del sprite real para
    // que la "base" de la silueta proyectada coincida con los pies.
    this.shadow.setOrigin(this.originX, this.originY - 0.12)
  }

  _setState(next, time) {
    this.state = next
    this._stateEnteredAt = time ?? this.scene.time.now
  }

  _applyBody() {
    if (!this.body) return
    const flipped = this.facing === -1
    // Al flipear, el cuerpo visible se mirrorea dentro del frame:
    // offset original (104) pasa a (256 - 104 - 120) = 32.
    const offX = flipped
      ? ENEMY_FRAME_SIZE - ENEMY_BODY_OFFSET_X - ENEMY_BODY_WIDTH
      : ENEMY_BODY_OFFSET_X
    this.body.setSize(ENEMY_BODY_WIDTH, ENEMY_BODY_HEIGHT, false)
    this.body.setOffset(offX, ENEMY_BODY_OFFSET_Y)
  }

  _alignZ(player, dt, time) {
    this._playReskinAnim('walk')
    const dy = player.y - this.y
    if (Math.abs(dy) <= Z_ALIGN_TOLERANCE) {
      this._setState('CHARGE_X', time)
      return
    }
    this.y += Math.sign(dy) * this.speed * dt
  }

  _chargeX(player, dt, time) {
    const dx = player.x - this.x
    const dy = player.y - this.y
    if (Math.abs(dy) > Z_REALIGN_THRESHOLD) {
      this._setState('ALIGN_Z', time)
      return
    }
    // Once within attack reach, stop moving. Without this the enemy
    // would keep walking forward while the attack is on cooldown,
    // cross the player, and oscillate around them flipping facing.
    if (Math.abs(dx) <= this.attackRange) {
      if (Math.abs(dy) <= 32 && time >= this.nextAttackAt) {
        this._startAttack(time)
        return
      }
      this._playReskinAnim('idle')
      return
    }
    this._playReskinAnim('walk')
    this.x += Math.sign(dx) * this.speed * dt
  }

  _playReskinAnim(stateKey) {
    if (!this._usesEnemySheets) return
    const key = `enemy-${stateKey}`
    if (!this.scene.anims.exists(key)) return
    if (this.anims.currentAnim && this.anims.currentAnim.key === key) return
    this.anims.play(key, true)
    if (stateKey === 'attack') {
      this.anims.timeScale = this._attackTimeScale
    } else if (stateKey === 'walk') {
      this.anims.timeScale = this._walkTimeScale
    } else {
      this.anims.timeScale = 1
    }
  }

  _startAttack(time) {
    this._setState('ATTACK', time)
    this._attackPhase = 'WINDUP'
    this.scene.events.emit(EVENTS.ENEMY_ATTACKED_PLAYER, { enemy: this, type: this.type })
    this._playReskinAnim('attack')
    if (this._windupTell) {
      this.setTint(TINT_TANK_WINDUP)
      this._queueAttackTimer(450, () => {
        if (this.active && this.baseTint != null && this.state !== 'DEATH') {
          this.setTint(this.baseTint)
        }
      })
    }

    this._queueAttackTimer(this.attackWindup, () => {
      if (!this.isAlive || this.state !== 'ATTACK') return
      this._attackPhase = 'ACTIVE'
      this._spawnAttackHitbox()
      this._queueAttackTimer(this.attackActive, () => {
        if (!this.isAlive || this.state !== 'ATTACK') return
        this._attackPhase = 'RECOVER'
        this._queueAttackTimer(this.attackRecover, () => {
          if (!this.isAlive || this.state !== 'ATTACK') return
          this._attackPhase = null
          this.nextAttackAt = this.scene.time.now + this.attackCooldown
          this._setState('ALIGN_Z')
        })
      })
    })
  }

  _queueAttackTimer(delay, fn) {
    const evt = this.scene.time.delayedCall(delay, fn)
    this._attackTimers.push(evt)
  }

  _cancelAttackTimers() {
    for (const evt of this._attackTimers) {
      if (evt && typeof evt.remove === 'function') evt.remove(false)
    }
    this._attackTimers.length = 0
  }

  _spawnAttackHitbox() {
    const hx = this.x + this.facing * this.attackRange * 0.7
    const hy = this.y - 16
    const w = this.attackRange * 1.2
    const h = 40
    const hitbox = new Hitbox(this.scene, hx, hy, w, h, {
      damage: this.attackDamage,
      ownerRef: this,
      ttl: this.attackActive,
    })
    if (!this.scene.enemyHitboxes) {
      this.scene.enemyHitboxes = this.scene.physics.add.group()
    }
    this.scene.enemyHitboxes.add(hitbox)
  }

  takeDamage(dmg, srcX, srcY) {
    if (!this.isAlive) return
    const now = this.scene.time.now
    if (now < this.iframesUntil) return

    this.hp -= dmg
    this.scene.events.emit(EVENTS.ENEMY_HIT, { enemy: this, damage: dmg, hp: this.hp })

    if (this.hp <= 0) {
      this._die()
      return
    }

    this.iframesUntil = now + this.iframesMs
    this._setState('HURT', now)
    this._attackPhase = null
    this._cancelAttackTimers()

    this.setTintFill(0xffffff)
    this.scene.time.delayedCall(80, () => {
      if (!this.active) return
      this.clearTint()
      if (this.baseTint != null) this.setTint(this.baseTint)
    })

    let dx = this.x - srcX
    let dy = this.y - srcY
    const len = Math.hypot(dx, dy)
    if (len === 0) {
      dx = -this.facing
      dy = 0
    } else {
      dx /= len
      dy /= len
    }
    const targetX = Phaser.Math.Clamp(this.x + dx * this.knockbackOnHit, X_MIN, X_MAX)
    const targetY = Phaser.Math.Clamp(this.y + dy * this.knockbackOnHit, Y_MIN, Y_MAX)
    this.scene.tweens.add({
      targets: this,
      x: targetX,
      y: targetY,
      duration: 80,
      ease: 'Quad.easeOut',
    })

    this.scene.time.delayedCall(HURT_DURATION_MS, () => {
      if (!this.active || !this.isAlive) return
      if (this.state === 'HURT') this._setState('ALIGN_Z')
    })
  }

  _die() {
    this.isAlive = false
    this._setState('DEATH')
    this._cancelAttackTimers()
    this._playReskinAnim('death')
    this.scene.events.emit(EVENTS.ENEMY_KILLED, {
      type: this.type,
      x: this.x,
      y: this.y,
    })
    if (this.body) this.body.enable = false
    if (this.shadow) {
      this.scene.tweens.add({
        targets: this.shadow,
        alpha: 0,
        duration: DEATH_FADE_MS,
        onComplete: () => {
          if (this.shadow) {
            this.shadow.destroy()
            this.shadow = null
          }
        },
      })
    }
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: DEATH_FADE_MS,
      onComplete: () => {
        if (this.active) this.destroy()
      },
    })
  }
}
